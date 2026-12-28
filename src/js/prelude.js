// Oracle behaviour that Postgres lacks or does differently, as functions and operators.
export const SYSDATE = '2026-11-13 09:30:00';

const div = ['int', 'bigint'].flatMap((a) => ['int', 'bigint'].map((b) => `
create function ora_div(${a}, ${b}) returns numeric language sql immutable as 'select $1::numeric operator(pg_catalog./) $2::numeric';
create operator / (leftarg = ${a}, rightarg = ${b}, function = ora_div);`)).join('');
const days = ['int', 'bigint', 'numeric'].map((t) => `
create function ora_add(timestamp, ${t}) returns timestamp language sql immutable as $$select $1 operator(pg_catalog.+) make_interval(secs => ($2::numeric * 86400)::float8)$$;
create function ora_radd(${t}, timestamp) returns timestamp language sql immutable as $$select ora.ora_add($2, $1)$$;
create function ora_sub(timestamp, ${t}) returns timestamp language sql immutable as $$select ora.ora_add($1, (operator(pg_catalog.-) $2))$$;
create operator + (leftarg = timestamp, rightarg = ${t}, function = ora_add);
create operator + (leftarg = ${t}, rightarg = timestamp, function = ora_radd);
create operator - (leftarg = timestamp, rightarg = ${t}, function = ora_sub);`).join('');
// Oracle converts text to a number when the two are compared.
const cmp = ['int', 'bigint', 'numeric'].flatMap((t) => [['=', 'eq'], ['<>', 'ne'], ['<', 'lt'], ['>', 'gt'], ['<=', 'le'], ['>=', 'ge']].map(([o, n]) => `
create function ora_${n}(text, ${t}) returns boolean language sql immutable as $$select $1::numeric operator(pg_catalog.${o}) $2::numeric$$;
create function ora_${n}(${t}, text) returns boolean language sql immutable as $$select $1::numeric operator(pg_catalog.${o}) $2::numeric$$;
create operator ${o} (leftarg = text, rightarg = ${t}, function = ora_${n});
create operator ${o} (leftarg = ${t}, rightarg = text, function = ora_${n});`)).join('');

const cat = ['int', 'bigint', 'numeric'].map((t) => `
create function ora_cat(text, ${t}) returns text language sql immutable as $$select nullif(concat($1, ora.to_char($2)), '')$$;
create function ora_cat(${t}, text) returns text language sql immutable as $$select nullif(concat(ora.to_char($1), $2), '')$$;
create operator || (leftarg = text, rightarg = ${t}, function = ora_cat);
create operator || (leftarg = ${t}, rightarg = text, function = ora_cat);`).join('');

export const PRELUDE = `
create schema ora;
set search_path = ora, pg_catalog;
create table dual (dummy text);
insert into dual values ('X');
create function ora_sysdate() returns timestamp language sql immutable as $$select timestamp '${SYSDATE}'$$;
create function ora_loop(nocycle boolean) returns boolean language plpgsql volatile as $$
begin
  if nocycle then return false; end if;
  raise exception 'ORA-01436: CONNECT BY loop in user data';
end $$;
${div}${days}${cmp}
create function ora_diff(timestamp, timestamp) returns numeric language sql immutable as
  $$select round(extract(epoch from ($1 operator(pg_catalog.-) $2))::numeric operator(pg_catalog./) 86400, 10)$$;
create operator - (leftarg = timestamp, rightarg = timestamp, function = ora_diff);

create function to_char(numeric) returns text language sql immutable as
  $$select regexp_replace(trim_scale($1)::text, '^(-?)0\\.', '\\1.')$$;
create function to_char(bigint) returns text language sql immutable as $$select $1::text$$;
create function to_char(int) returns text language sql immutable as $$select $1::text$$;
create function to_char(text) returns text language sql immutable as $$select $1$$;
create function to_char(timestamp) returns text language sql immutable as $$select upper(pg_catalog.to_char($1, 'DD-MON-YY'))$$;
-- FM switches padding off for the rest of an Oracle mask, but only for the next element in Postgres.
create function to_char(timestamp, text) returns text language plpgsql immutable as $$
declare f text := ''; part text; i int := 0;
begin
  foreach part in array string_to_array(pg_catalog.replace($2, 'RR', 'YY'), 'FM') loop
    f := concat(f, case when mod(i, 2) = 1 then pg_catalog.regexp_replace(part, '(MONTH|DAY|DDD|DD|MM|HH24|HH12|HH|MI|SS|WW|IW)', 'FM\\1', 'gi') else part end);
    i := i + 1;
  end loop;
  return pg_catalog.to_char($1, f);
end $$;
create function to_number(text) returns numeric language plpgsql immutable as $$
begin return $1::numeric; exception when others then raise exception 'ORA-01722: invalid number'; end $$;
create function to_date(text, text) returns timestamp language plpgsql immutable as $$
declare r timestamp; f text := pg_catalog.replace($2, 'RR', 'YY'); m text;
begin
  if $1 is null then return null; end if;
  begin r := to_timestamp($1, f)::timestamp;
  exception when others then
    if sqlerrm like '%out of range%' then
      m := case when strpos(f, 'MM') > 0 then pg_catalog.substr($1, strpos(f, 'MM'), 2) end;
      if m ~ '^\\d\\d$' and m::int not between 1 and 12 then raise exception 'ORA-01843: not a valid month'; end if;
      raise exception 'ORA-01839: date not valid for month specified';
    end if;
    raise exception 'ORA-01861: literal does not match format string';
  end;
  if regexp_replace(upper(pg_catalog.to_char(r, f)), '\\m0+(?=\\d)|\\s', '', 'g') operator(pg_catalog.<>) regexp_replace(upper($1), '\\m0+(?=\\d)|\\s', '', 'g')
  then raise exception 'ORA-01861: literal does not match format string'; end if;
  return r;
end $$;
create function to_date(text) returns timestamp language plpgsql immutable as $$
begin raise exception 'ORA-01861: literal does not match format string (always give TO_DATE a format mask)'; end $$;

create function ora_cat(text, text) returns text language sql immutable as
  $$select nullif(concat($1, $2), '')$$;
create function ora_cat(text, timestamp) returns text language sql immutable as $$select nullif(concat($1, ora.to_char($2)), '')$$;
create function ora_cat(timestamp, text) returns text language sql immutable as $$select nullif(concat(ora.to_char($1), $2), '')$$;
create operator || (leftarg = text, rightarg = text, function = ora_cat);
${cat}create operator || (leftarg = text, rightarg = timestamp, function = ora_cat);
create operator || (leftarg = timestamp, rightarg = text, function = ora_cat);

create function ora_trim(text) returns text language sql immutable as $$select nullif(btrim($1), '')$$;
create function ltrim(text) returns text language sql immutable as $$select nullif(pg_catalog.ltrim($1), '')$$;
create function rtrim(text) returns text language sql immutable as $$select nullif(pg_catalog.rtrim($1), '')$$;
create function ltrim(text, text) returns text language sql immutable as $$select nullif(pg_catalog.ltrim($1, $2), '')$$;
create function rtrim(text, text) returns text language sql immutable as $$select nullif(pg_catalog.rtrim($1, $2), '')$$;
create function replace(text, text, text) returns text language sql immutable as $$select nullif(pg_catalog.replace($1, coalesce($2, ''), coalesce($3, '')), '')$$;
create function replace(text, text) returns text language sql immutable as $$select nullif(pg_catalog.replace($1, coalesce($2, ''), ''), '')$$;
create function substr(text, int) returns text language sql immutable as
  $$select case when $2 >= 0 then nullif(pg_catalog.substr($1, greatest($2, 1)), '') when - $2 > length($1) then null else pg_catalog.right($1, - $2) end$$;
create function substr(text, int, int) returns text language sql immutable as
  $$select case when $3 < 1 then null else nullif(pg_catalog.left(ora.substr($1, $2), $3), '') end$$;
create function instr(text, text) returns int language sql immutable as $$select strpos($1, $2)$$;
create function instr(text, text, int) returns int language plpgsql immutable as $$
declare p int;
begin
  if $3 < 0 then
    p := strpos(reverse($1), reverse($2));
    return case when p = 0 then 0 else length($1) - p - length($2) + 2 end;
  end if;
  p := strpos(pg_catalog.substr($1, $3), $2);
  return case when p = 0 then 0 else p + $3 - 1 end;
end $$;
create function instr(text, text, int, int) returns int language plpgsql immutable as $$
declare p int := $3 - 1; k int;
begin
  for k in 1..$4 loop
    p := ora.instr($1, $2, p + 1);
    if p = 0 then return 0; end if;
  end loop;
  return p;
end $$;
create function lpad(numeric, int, text) returns text language sql immutable as $$select pg_catalog.lpad(ora.to_char($1), $2, $3)$$;
create function rpad(numeric, int, text) returns text language sql immutable as $$select pg_catalog.rpad(ora.to_char($1), $2, $3)$$;
create function regexp_replace(text, text, text) returns text language sql immutable as $$select nullif(pg_catalog.regexp_replace($1, $2, coalesce($3, ''), 'g'), '')$$;

create function trunc(timestamp) returns timestamp language sql immutable as $$select date_trunc('day', $1)$$;
create function trunc(timestamp, text) returns timestamp language plpgsql immutable as $$
declare u text := case upper($2)
  when 'MM' then 'month' when 'MON' then 'month' when 'MONTH' then 'month'
  when 'YYYY' then 'year' when 'YEAR' then 'year' when 'YY' then 'year' when 'Y' then 'year'
  when 'Q' then 'quarter' when 'IW' then 'week' when 'DD' then 'day' when 'HH24' then 'hour' when 'MI' then 'minute' end;
begin
  if u is null then raise exception 'NOTHERE: TRUNC with the format %', $2; end if;
  return date_trunc(u, $1);
end $$;
create function last_day(timestamp) returns timestamp language sql immutable as
  $$select date_trunc('month', $1) operator(pg_catalog.+) interval '1 month - 1 day' operator(pg_catalog.+) ($1 operator(pg_catalog.-) date_trunc('day', $1))$$;
create function add_months(timestamp, numeric) returns timestamp language sql immutable as $$
  select case when date_trunc('day', $1) operator(pg_catalog.=) date_trunc('day', ora.last_day($1))
    then ora.last_day($1 operator(pg_catalog.+) make_interval(months => trunc($2)::int))
    else $1 operator(pg_catalog.+) make_interval(months => trunc($2)::int) end$$;
create function months_between(timestamp, timestamp) returns numeric language sql immutable as $$
  select (extract(year from $1) - extract(year from $2)) * 12 + extract(month from $1) - extract(month from $2)
    + case when extract(day from $1) = extract(day from $2)
             or (date_trunc('day', $1) = date_trunc('day', ora.last_day($1)) and date_trunc('day', $2) = date_trunc('day', ora.last_day($2)))
           then 0
           else (extract(day from $1) - extract(day from $2)
             + ((extract(epoch from $1::time) - extract(epoch from $2::time))::numeric operator(pg_catalog./) 86400)) operator(pg_catalog./) 31 end$$;
`;
