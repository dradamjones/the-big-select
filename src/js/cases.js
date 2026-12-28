import { witness, RUN_DATE, PAY_DATE } from './data.js';

const both = (v) => ({ main: v, alt: v });
const ACTIVE = `paam.assignment_status_type = 'ACTIVE'
AND    paam.assignment_type = 'E'
AND    paam.primary_flag = 'Y'
AND    paam.effective_latest_change = 'Y'`;

export const CASES = [
  {
    id: 'locker',
    scene: 'lockers',
    client: 'stokes',
    clientName: 'Wilhelmina Stokes, Cold Stores',
    title: 'The Name on the Locker',
    depth: 'Dry land',
    teaches: 'Starts from SELECT * and builds up, one word at a time',
    brief: [
      'It was early and it was wet. Wilhelmina Stokes runs the cold stores at Harlan Quay Freight, and she’d found a locker nobody had opened in years.',
      'Inside was a good wool coat with fourteen pounds in the pocket. The label said **O. Osei**. The stencil on the door said **Night Chill Store**.',
      '“There’s no Night Chill Store,” she said. “And I’ve never heard of an O. Osei. But it’s a good coat, and somebody’s cold.”',
      'She sat me down at her terminal. I know people. I don’t know much SQL. We’d have to start at the beginning.',
    ],
    params: [],
    questions: [
      {
        title: 'The whole drawer',
        text: ['Departments first. They live in a table with a long name: `HR_ALL_ORGANIZATION_UNITS_F_VL`.', 'Show **everything** in it.'],
        columns: ['every column'],
        hints: ['Press `SELECT`, then `*`, then `FROM`, then the name of the table.', 'The `*` and the table’s name are both at the top of the table’s card.', 'It’s four pieces long: `SELECT * FROM hr_all_organization_units_f_vl`.'],
        answer: `SELECT *
FROM   hr_all_organization_units_f_vl`,
        traps: [`SELECT * FROM hr_all_organization_units_f_vl WHERE organization_id = 116`],
        after: 'Twenty rows. It’s all in there somewhere, which is what people say about haystacks.',
      },
      {
        title: 'Just what I need',
        text: ['The dates were making my eyes ache.', 'Show the same rows, but only the **number** and **name** of each department.'],
        columns: ['organization ID', 'name'],
        hints: ['Name the columns you want in place of the `*`.', 'Separate them with a comma. If you use the buttons, the comma goes in by itself.', 'Start with `SELECT organization_id, name`.'],
        answer: `SELECT organization_id, name
FROM   hr_all_organization_units_f_vl`,
        traps: [`SELECT name, organization_id FROM hr_all_organization_units_f_vl WHERE organization_id > 111`],
        after: 'Better. And there it was, a few lines down: Night Chill Store. So it had been real once.',
      },
      {
        title: 'The place that isn’t there',
        text: ['“I told you,” Stokes said. “There’s no such place.” The table said otherwise, so I asked it when.', 'Show the name and **end date** of the department called **Night Chill Store**.'],
        columns: ['name', 'effective end date'],
        hints: ['Use `WHERE` to keep one row.', 'The test is on the `NAME` column. You’ll find the name in quotes under Filters.', 'End with `WHERE name = \'Night Chill Store\'`.'],
        answer: `SELECT name, effective_end_date
FROM   hr_all_organization_units_f_vl
WHERE  name = 'Night Chill Store'`,
        traps: [`SELECT name, effective_end_date FROM hr_all_organization_units_f_vl`],
        after: 'It ended on 31 March 2023. Departments don’t die, though. Look at that number again: 116.',
      },
      {
        title: 'New paint, same door',
        text: ['A name can change. The number underneath doesn’t.', 'Show the name, start date and end date of every row for department number **116**.'],
        columns: ['name', 'effective start date', 'effective end date'],
        hints: ['The number is in `ORGANIZATION_ID`.', 'Numbers don’t need quotes.', 'End with `WHERE organization_id = 116`.'],
        answer: `SELECT name, effective_start_date, effective_end_date
FROM   hr_all_organization_units_f_vl
WHERE  organization_id = 116`,
        traps: [`SELECT name, effective_start_date, effective_end_date FROM hr_all_organization_units_f_vl WHERE name = 'Cold Store Night'`],
        after: 'Night Chill Store, then Cold Store Night from the very next day. The year 4712 is how Oracle says “until further notice”. Stokes looked at the ceiling. “I’ve run it for years,” she said. “Nobody told me it had a maiden name.”',
      },
      {
        title: 'Two Oseis',
        text: ['Now the coat. People’s names have their own table, `PER_PERSON_NAMES_F`.', 'Find everybody whose last name is, or was, **Osei**. Show their person ID, display name and the end date of that name.'],
        columns: ['person ID', 'display name', 'effective end date'],
        hints: ['It’s the same shape as before, with a different table.', 'The test is on `LAST_NAME`.', 'End with `WHERE last_name = \'Osei\'`.'],
        answer: `SELECT person_id, display_name, effective_end_date
FROM   per_person_names_f
WHERE  last_name = 'Osei'`,
        traps: [`SELECT person_id, display_name, effective_end_date FROM per_person_names_f`],
        after: 'Two of them. Yusuf was still Osei. Omar’s name had an end date on it, and it wasn’t in the year 4712.',
      },
      {
        named: true,
        title: 'The name that stopped',
        text: ['“People don’t just stop having a name,” Stokes said.', 'Find the **Osei** whose name ended **before today**. Show the person ID and display name.'],
        columns: ['person ID', 'display name'],
        hints: ['You need two tests, joined with `AND`.', '`SYSDATE` is today. A date before today is less than it.', 'The second test is `effective_end_date < SYSDATE`.'],
        answer: `SELECT person_id, display_name
FROM   per_person_names_f
WHERE  last_name = 'Osei'
AND    effective_end_date < SYSDATE`,
        traps: [`SELECT person_id, display_name FROM per_person_names_f WHERE last_name = 'Osei'`],
        after: 'Omar Osei, person 300300. I had a name that had stopped and a number that hadn’t. I knew which one to follow.',
      },
      {
        named: true,
        ordered: true,
        title: 'What he goes by now',
        text: ['Same trick as the department. Forget the name and follow the number.', 'Show the start date and display name of every row for person **300300**, **earliest first**.'],
        columns: ['effective start date', 'display name'],
        hints: ['Test `PERSON_ID`, not the name.', 'Sort with `ORDER BY`. It goes last.', 'End with `WHERE person_id = 300300 ORDER BY effective_start_date`.'],
        answer: `SELECT effective_start_date, display_name
FROM   per_person_names_f
WHERE  person_id = 300300
ORDER  BY effective_start_date`,
        traps: [`SELECT effective_start_date, display_name FROM per_person_names_f WHERE person_id = 300300 ORDER BY effective_start_date DESC`],
        after: 'Omar Osei until December 2024, Omar Adeyemi ever since. “Omar?” said Stokes. “I know Omar. He got married. He’s been complaining about the cold for two winters.”',
      },
      {
        title: 'As things stand',
        text: ['The coat had an owner. But Stokes wanted the board by the door put right, with no dead names on it.', 'List the departments that exist **today**. That means today falls between the start date and the end date.'],
        columns: ['name'],
        hints: ['Use `BETWEEN`. It has its own `AND` in the middle.', 'Start the test with `SYSDATE`, not with a column.', 'End with `WHERE SYSDATE BETWEEN effective_start_date AND effective_end_date`.'],
        answer: `SELECT name
FROM   hr_all_organization_units_f_vl
WHERE  SYSDATE BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT name FROM hr_all_organization_units_f_vl`],
        after: 'Eighteen, down from twenty. That one line is most of what there is to know about Fusion tables. Any table with an F or an M on the end of its name wants it.',
      },
      {
        title: 'Names in use',
        text: ['“Now the people,” said Stokes. “Their proper names, one each.” Some people have a second, local version of their name on file. The one reports use has a `NAME_TYPE` of `GLOBAL`.', 'List the **global** names in use today. This time, take the time of day off `SYSDATE` with `TRUNC`.'],
        columns: ['display name'],
        hints: ['Use two tests: one on `NAME_TYPE` and one on the dates.', 'It’s the last date test again, with `TRUNC(SYSDATE)` where `SYSDATE` was.', 'End with `WHERE name_type = \'GLOBAL\' AND TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`.'],
        answer: `SELECT display_name
FROM   per_person_names_f
WHERE  name_type = 'GLOBAL'
AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT display_name FROM per_person_names_f WHERE TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`],
        after: 'Plain `SYSDATE` would have worked this morning, as it happens. It goes wrong on somebody’s last day, and you don’t find out until they tell you. `TRUNC` is cheap insurance.',
      },
      {
        named: true,
        title: 'Two drawers at once',
        text: ['Nobody at Harlan Quay says “person 300300”. They use a person number, and that’s in another table, `PER_ALL_PEOPLE_F`.', 'Show the **person number** and **display name** in each row for person 300300. The number comes from one table and the name from the other.'],
        columns: ['person number', 'display name'],
        hints: ['Put both tables after `FROM`, with a comma between them.', 'Both have a `PERSON_ID`. Rows belong together when those match.', 'You need two tests: `papf.person_id = ppnf.person_id` and `papf.person_id = 300300`.'],
        answer: `SELECT papf.person_number, ppnf.display_name
FROM   per_all_people_f papf, per_person_names_f ppnf
WHERE  papf.person_id = ppnf.person_id
AND    papf.person_id = 300300`,
        traps: [`SELECT papf.person_number, ppnf.display_name FROM per_all_people_f papf, per_person_names_f ppnf WHERE papf.person_id = 300300`],
        after: 'Number 1104, two names, one man. Leave out the matching line and you’d have paired him with everybody in the building.',
      },
      {
        key: 'ghost.1',
        title: 'Everybody on file',
        text: ['“One more,” said Stokes. “A proper list for the wall. Everybody, once each, so this doesn’t happen again.” You’ve already got all the pieces.',
          'List everyone on file **as of today**, with their person number and global name. Both tables have start and end dates, so check both.'],
        columns: ['person number', 'display name'],
        hints: ['Start from your last answer and take out the test for 300300.',
          'Add `ppnf.name_type = \'GLOBAL\'`, so nobody appears twice.',
          'Then add the `TRUNC(SYSDATE) BETWEEN` test twice: once with `papf.` dates and once with `ppnf.` dates.'],
        answer: `SELECT papf.person_number, ppnf.display_name
FROM   per_all_people_f papf, per_person_names_f ppnf
WHERE  papf.person_id = ppnf.person_id
AND    ppnf.name_type = 'GLOBAL'
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date`,
        traps: [`SELECT papf.person_number, ppnf.display_name FROM per_all_people_f papf, per_person_names_f ppnf WHERE papf.person_id = ppnf.person_id`,
          `SELECT papf.person_number, ppnf.display_name FROM per_all_people_f papf, per_person_names_f ppnf WHERE papf.person_id = ppnf.person_id AND ppnf.name_type = 'GLOBAL' AND SYSDATE BETWEEN papf.effective_start_date AND papf.effective_end_date`],
        after: 'It’s a long list, and it’s right. An hour ago I couldn’t have picked out one column.',
      },
    ],
    close: [
      'Omar Adeyemi put the coat on in the corridor. It was a little tight. He found the fourteen pounds and laughed, and then he went quiet, the way people do when an old name catches up with them.',
      '“You’re good at this,” said Stokes. “You should talk to Ines Calloway, upstairs in Payroll. She’s got a list as well. She says it’s the wrong length.”',
    ],
    lessons: [
      'Names change and IDs don’t. Join and search on the ID.',
      'Tables ending in `_F` or `_M` keep history, so nearly every query needs `TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`, once for each of them.',
      'The end date 31-DEC-4712 means the row is still in force.',
      'Names need `NAME_TYPE = \'GLOBAL\'`, or some people appear twice.',
    ],
  },
  {
    id: 'ghost',
    scene: 'office',
    client: 'calloway',
    clientName: 'Ines Calloway, People and Payroll',
    title: 'The Ghost on the Payroll',
    depth: 'Shallow water',
    teaches: 'Joins, counting, and finding what isn’t there',
    brief: [
      'The rain had been working on Port Verity since Tuesday and it was starting to win. I had my feet on the desk and a cold coffee going colder when Ines Calloway called. She runs People and Payroll at Harlan Quay Freight, and she doesn’t waste words, so when she spent four of them saying “something is not right” I took my feet down.',
      '“The wage bill is up and the headcount isn’t,” she said. “I’ve asked three people why. I got three answers.”',
      '“Anybody else know you’re calling?”',
      '“No,” she said. “That’s the other thing that’s not right.”',
      'She gave me a login to the Fusion tables, read only. It’s Friday, 13 November 2026. I’ve never been superstitious, but I’ve always been careful about dates.',
    ],
    params: [{ name: 'P_PAY_DATE', type: 'date', values: both(PAY_DATE), note: 'The October pay run' }],
    questions: [
      {
        key: 'ghost.rows',
        title: 'What counts as working here',
        text: ['Calloway pushed the assignments table across the desk. “Contractors, leavers, second jobs, corrections. It’s all in there,” she said. “Four columns tell you what’s real.”',
          'List the assignments that are real **today**: status `ACTIVE`, type `E` for employee, primary flag `Y`, and latest change `Y`. Check the dates too.'],
        columns: ['assignment number'],
        hints: ['It’s one table, `PER_ALL_ASSIGNMENTS_M`, with five tests joined by `AND`.',
          'The four columns are `ASSIGNMENT_STATUS_TYPE`, `ASSIGNMENT_TYPE`, `PRIMARY_FLAG` and `EFFECTIVE_LATEST_CHANGE`.',
          'The fifth test is the one you know: `TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`.'],
        answer: `SELECT assignment_number
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    assignment_type = 'E'
AND    primary_flag = 'Y'
AND    effective_latest_change = 'Y'
AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT assignment_number FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`],
        after: '“Learn those four by heart,” Calloway said. “Leave one out and the number still looks fine. That’s what’s wrong with it.”',
      },
      {
        key: 'ghost.crew',
        title: 'The day crew',
        text: ['An assignment knows its department by number. The number means nothing until you look it up.',
          'List the real assignments in **Cold Store Day** today. Same four tests as before, plus the department’s name from `HR_ALL_ORGANIZATION_UNITS_F_VL`.'],
        columns: ['assignment number'],
        hints: ['Join the two tables on `ORGANIZATION_ID`.',
          'Keep everything from the last question, put `paam.` in front of those columns, and add `haou.name = \'Cold Store Day\'`.',
          'Departments have start and end dates too, so date-check both tables.'],
        answer: `SELECT paam.assignment_number
FROM   per_all_assignments_m paam, hr_all_organization_units_f_vl haou
WHERE  paam.organization_id = haou.organization_id
AND    haou.name = 'Cold Store Day'
AND    ${ACTIVE}
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date`,
        traps: [`SELECT paam.assignment_number FROM per_all_assignments_m paam, hr_all_organization_units_f_vl haou WHERE paam.organization_id = haou.organization_id AND haou.name = 'Cold Store Day' AND TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date`],
        after: 'A column of numbers with an E in front. Nobody ever recognised a colleague by one of those. I needed names.',
      },
      {
        key: 'ghost.2',
        title: 'Who’s really in the cold',
        text: ['Wilhelmina Stokes runs the cold stores, and she looked at me the way people look at weather. “My day crew? I know every one of them. Check your computer against me.”',
          'Take your last query and put names to it. List the people who work in **Cold Store Day** today, with their job as it’s called now. It’s the same idea three more times: join a table, then check its dates.'],
        columns: ['person number', 'display name', 'job name'],
        hints: ['You need five tables. People, names and assignments join on `PERSON_ID`, departments on `ORGANIZATION_ID`, and jobs on `JOB_ID`.',
          'Departments and jobs are date-effective too. One of those jobs used to have another name.',
          'Filter with `ASSIGNMENT_STATUS_TYPE = \'ACTIVE\'`, `ASSIGNMENT_TYPE = \'E\'`, `PRIMARY_FLAG = \'Y\'` and `EFFECTIVE_LATEST_CHANGE = \'Y\'`, then date-check all five tables.'],
        answer: `SELECT papf.person_number, ppnf.display_name, pjf.name
FROM   per_all_people_f papf, per_person_names_f ppnf, per_all_assignments_m paam,
       hr_all_organization_units_f_vl haou, per_jobs_f_vl pjf
WHERE  papf.person_id = ppnf.person_id
AND    papf.person_id = paam.person_id
AND    paam.organization_id = haou.organization_id
AND    paam.job_id = pjf.job_id
AND    haou.name = 'Cold Store Day'
AND    ppnf.name_type = 'GLOBAL'
AND    ${ACTIVE}
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date`,
        traps: [`SELECT papf.person_number, ppnf.display_name, pjf.name FROM per_all_people_f papf JOIN per_person_names_f ppnf ON ppnf.person_id = papf.person_id AND ppnf.name_type = 'GLOBAL' JOIN per_all_assignments_m paam ON paam.person_id = papf.person_id JOIN hr_all_organization_units_f_vl haou ON haou.organization_id = paam.organization_id JOIN per_jobs_f_vl pjf ON pjf.job_id = paam.job_id WHERE haou.name = 'Cold Store Day' AND SYSDATE BETWEEN papf.effective_start_date AND papf.effective_end_date AND SYSDATE BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date AND SYSDATE BETWEEN paam.effective_start_date AND paam.effective_end_date AND SYSDATE BETWEEN pjf.effective_start_date AND pjf.effective_end_date`],
        after: 'Stokes ran a finger down the list and nodded at every name. “Now ask me who isn’t on it,” she said. “Somebody who used to be. The bank still sends me their payslips.”',
      },
      {
        key: 'ghost.bank',
        title: 'The bank’s own list',
        text: ['The bank keeps its own list: `XX_PAYROLL_REGISTER`. It isn’t a Fusion table. It’s just the truth about where the money went.',
          'Show everyone who was paid on the pay date in `:P_PAY_DATE`, and how much.'],
        columns: ['person number', 'net pay'],
        hints: ['One table and one test.', 'The column to test is `PAY_DATE`. Use the parameter where you’d normally put a value.', '`WHERE pay_date = :P_PAY_DATE`, with no quotes.'],
        answer: `SELECT person_number, net_pay
FROM   xx_payroll_register
WHERE  pay_date = :P_PAY_DATE`,
        traps: [`SELECT person_number, net_pay FROM xx_payroll_register`],
        after: 'Eighty-three payslips in one night. Money moves quietly when nobody’s listening.',
      },
      {
        key: 'ghost.count',
        title: 'Adding it up',
        text: ['One month tells you a wage. Four months tell you a habit.',
          'For **each person** in the register, count their payslips and add up their net pay. Use every pay date this time.'],
        columns: ['person number', 'number of payslips', 'total net pay'],
        hints: ['One row for each person means `GROUP BY person_number`.', 'Count with `COUNT(*)` and add up with `SUM(net_pay)`.', 'Show `person_number`, `COUNT(*)` and `SUM(net_pay)`, from the register, grouped by `person_number`.'],
        answer: `SELECT person_number, COUNT(*), SUM(net_pay)
FROM   xx_payroll_register
GROUP  BY person_number`,
        traps: [`SELECT person_number, 1, net_pay FROM xx_payroll_register`],
        after: 'Regular as the tide, all of them. That’s the trouble with a good fraud. It never misses a payday.',
      },
      {
        key: 'ghost.shared',
        title: 'Sharing an account',
        text: ['Every payslip has a bank reference, which is the account the money landed in. Most accounts belong to one person.',
          'Find the bank references used by **more than one person**, and say how many people use each.'],
        columns: ['bank reference', 'number of people'],
        hints: ['Group by `BANK_REF` this time.', 'Everybody appears once a month, so count different people: `COUNT(DISTINCT person_number)`.', 'To keep only the shared ones, add `HAVING COUNT(DISTINCT person_number) > 1`.'],
        answer: `SELECT bank_ref, COUNT(DISTINCT person_number)
FROM   xx_payroll_register
GROUP  BY bank_ref
HAVING COUNT(DISTINCT person_number) > 1`,
        traps: [`SELECT bank_ref, COUNT(*) FROM xx_payroll_register GROUP BY bank_ref HAVING COUNT(*) > 1`],
        after: 'Two people sharing an account is a marriage. Four is a business. I wrote both references down and kept my mouth shut.',
      },
      {
        key: 'ghost.missing',
        title: 'The ones who aren’t there',
        text: ['Before you go after people who shouldn’t be paid, practise on people who aren’t.',
          'List everyone on file today who has **no payslip at all** in the register.'],
        columns: ['person number'],
        hints: ['You’re looking for something that isn’t there. `NOT EXISTS` was made for that.', 'The outer query is `PER_ALL_PEOPLE_F` with a date check. The inner one looks in `XX_PAYROLL_REGISTER` for the same `PERSON_NUMBER`.', 'Inside the brackets: `SELECT 1 FROM xx_payroll_register reg WHERE reg.person_number = papf.person_number`.'],
        answer: `SELECT papf.person_number
FROM   per_all_people_f papf
WHERE  TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    NOT EXISTS (SELECT 1
                   FROM   xx_payroll_register reg
                   WHERE  reg.person_number = papf.person_number)`,
        traps: [`SELECT papf.person_number FROM per_all_people_f papf WHERE TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date`],
        after: 'Agency hands, who send an invoice, and people who left long ago. Nothing wrong with any of them. Now turn the question round.',
      },
      {
        key: 'ghost.3',
        title: 'Paid for nothing',
        text: ['On file and unpaid is ordinary. Paid and not working is something else.',
          'For the pay date in `:P_PAY_DATE`, find everyone who was paid but had **no active employee assignment on that date**.'],
        columns: ['person number', 'net pay', 'bank reference'],
        hints: ['It’s the last question the other way round: start from the register, and use `NOT EXISTS` to look for an assignment.',
          'The register only knows person numbers, so the subquery has to go through `PER_ALL_PEOPLE_F` to reach assignments.',
          'Check the assignment’s dates against the pay date, not `SYSDATE`. Leavers keep an `INACTIVE` row, so status matters too.'],
        answer: `SELECT reg.person_number, reg.net_pay, reg.bank_ref
FROM   xx_payroll_register reg
WHERE  reg.pay_date = :P_PAY_DATE
AND    NOT EXISTS (SELECT 1
                   FROM   per_all_people_f papf, per_all_assignments_m paam
                   WHERE  papf.person_number = reg.person_number
                   AND    paam.person_id = papf.person_id
                   AND    paam.assignment_type = 'E'
                   AND    paam.assignment_status_type = 'ACTIVE'
                   AND    paam.effective_latest_change = 'Y'
                   AND    reg.pay_date BETWEEN papf.effective_start_date AND papf.effective_end_date
                   AND    reg.pay_date BETWEEN paam.effective_start_date AND paam.effective_end_date)`,
        traps: [`SELECT reg.person_number, reg.net_pay, reg.bank_ref FROM xx_payroll_register reg, per_all_people_f p, per_periods_of_service s WHERE reg.pay_date = :P_PAY_DATE AND p.person_number = reg.person_number AND s.person_id = p.person_id AND s.actual_termination_date < reg.pay_date AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date`,
          `SELECT reg.person_number, reg.net_pay, reg.bank_ref FROM xx_payroll_register reg WHERE reg.pay_date = :P_PAY_DATE AND NOT EXISTS (SELECT 1 FROM per_all_people_f p, per_all_assignments_m a WHERE p.person_number = reg.person_number AND a.person_id = p.person_id AND reg.pay_date BETWEEN a.effective_start_date AND a.effective_end_date)`],
        after: 'More names than I wanted. Two were only suspended, still on the books and still owed. Some had left in October and were owed a last payslip. That’s not a crime, that’s arithmetic. The others I didn’t like at all.',
      },
      {
        key: 'ghost.4',
        title: 'The long dead',
        text: ['An honest final payslip turns up within a few weeks. I gave it 45 days, which is generous. Watch out for the ones who left and came back: they’ve got an old termination date and a clear conscience.',
          'Find people whose **latest** period of service has ended, and who were still being paid **more than 45 days** after it did. Count those late payslips and add them up.'],
        columns: ['person number', 'termination date', 'number of late payslips', 'total net pay'],
        hints: ['`PER_PERIODS_OF_SERVICE` has a row for each stint. You only want each person’s last one.',
          'For the last one, use `NOT EXISTS` a later period, or `ROW_NUMBER() OVER (PARTITION BY person_id ORDER BY date_start DESC)`.',
          'In Oracle, date plus a number is days: `reg.pay_date > ppos.actual_termination_date + 45`. Then group by person and termination date.'],
        answer: `SELECT papf.person_number, ppos.actual_termination_date,
       COUNT(*) AS late_payslips, SUM(reg.net_pay) AS total_net_pay
FROM   per_periods_of_service ppos, per_all_people_f papf, xx_payroll_register reg
WHERE  papf.person_id = ppos.person_id
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    reg.person_number = papf.person_number
AND    reg.pay_date > ppos.actual_termination_date + 45
AND    NOT EXISTS (SELECT 1 FROM per_periods_of_service later
                   WHERE  later.person_id = ppos.person_id
                   AND    later.date_start > ppos.date_start)
GROUP  BY papf.person_number, ppos.actual_termination_date`,
        traps: [`SELECT p.person_number, s.actual_termination_date, COUNT(*), SUM(r.net_pay) FROM per_periods_of_service s, per_all_people_f p, xx_payroll_register r WHERE p.person_id = s.person_id AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date AND r.person_number = p.person_number AND r.pay_date > s.actual_termination_date + 45 GROUP BY p.person_number, s.actual_termination_date`,
          `SELECT p.person_number, s.actual_termination_date, COUNT(*), SUM(r.net_pay) FROM per_periods_of_service s, per_all_people_f p, xx_payroll_register r WHERE p.person_id = s.person_id AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date AND r.person_number = p.person_number AND r.pay_date > s.actual_termination_date AND NOT EXISTS (SELECT 1 FROM per_periods_of_service l WHERE l.person_id = s.person_id AND l.date_start > s.date_start) GROUP BY p.person_number, s.actual_termination_date`],
        after: 'Three of them. Gone since the spring and drawing wages into the autumn. Ghosts don’t spend money, though. Somebody living does that for them.',
      },
      {
        key: 'ghost.5',
        title: 'Follow the money',
        text: ['Three ghosts, one bank reference. I’d have been disappointed if it had been two.',
          'Find the **current active employee** whose own pay goes to the same bank reference as the ghosts’. A couple at Harlan Quay share a joint account, so sharing one isn’t enough: it has to be shared with a ghost. Don’t type the reference in. Make the query find it.'],
        columns: ['person number', 'display name', 'job name'],
        hints: ['Turn your last answer into a `WITH` clause that gives the ghosts’ bank references.',
          'Then look in the register for other people paid to those references, and keep the ones with an active assignment today.',
          'The same person is paid every month, so the register will repeat them. `DISTINCT`, `EXISTS` or a single pay date will settle it.'],
        answer: `WITH ghost_accounts AS (
  SELECT DISTINCT reg.bank_ref
  FROM   per_periods_of_service ppos, per_all_people_f papf, xx_payroll_register reg
  WHERE  papf.person_id = ppos.person_id
  AND    reg.person_number = papf.person_number
  AND    reg.pay_date BETWEEN papf.effective_start_date AND papf.effective_end_date
  AND    reg.pay_date > ppos.actual_termination_date + 45
  AND    NOT EXISTS (SELECT 1 FROM per_periods_of_service later
                     WHERE  later.person_id = ppos.person_id
                     AND    later.date_start > ppos.date_start)
)
SELECT papf.person_number, ppnf.display_name, pjf.name
FROM   per_all_people_f papf, per_person_names_f ppnf, per_all_assignments_m paam, per_jobs_f_vl pjf
WHERE  papf.person_id = ppnf.person_id
AND    papf.person_id = paam.person_id
AND    paam.job_id = pjf.job_id
AND    ppnf.name_type = 'GLOBAL'
AND    ${ACTIVE}
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date
AND    EXISTS (SELECT 1 FROM xx_payroll_register reg, ghost_accounts g
               WHERE  reg.bank_ref = g.bank_ref
               AND    reg.person_number = papf.person_number)`,
        traps: [`SELECT p.person_number, n.display_name, j.name FROM per_all_people_f p, per_person_names_f n, per_all_assignments_m a, per_jobs_f_vl j WHERE p.person_id = n.person_id AND p.person_id = a.person_id AND a.job_id = j.job_id AND n.name_type = 'GLOBAL' AND a.assignment_type = 'E' AND a.assignment_status_type = 'ACTIVE' AND a.primary_flag = 'Y' AND a.effective_latest_change = 'Y' AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date AND SYSDATE BETWEEN n.effective_start_date AND n.effective_end_date AND SYSDATE BETWEEN a.effective_start_date AND a.effective_end_date AND SYSDATE BETWEEN j.effective_start_date AND j.effective_end_date AND p.person_number IN (SELECT person_number FROM xx_payroll_register WHERE bank_ref IN (SELECT bank_ref FROM xx_payroll_register GROUP BY bank_ref HAVING COUNT(DISTINCT person_number) > 1))`],
        after: 'Lyle Ferrant, Payroll Analyst. Nine years on the job, a desk by the window, and three dead assignments working for him around the clock.',
      },
    ],
    close: ['Ferrant didn’t run. He asked how I’d found him, and I told him the truth: he’d kept the ghosts’ payslips going and forgotten that termination dates don’t forget.',
      'Calloway read the file twice and put it in a drawer that locks. “How many more of these are there?”, she said. I told her I’d been hired for one. She looked at the rain. “You’re hired for two,” she said.'],
    lessons: ['**Date-check every `_F` and `_M` table**, not just the first. One missed table doubles rows without an error.',
      '**Active staff takes four filters and a date**: status, type, primary flag, latest change. Decide each one on purpose.',
      '**The as-at date is a choice.** “Paid for nothing” used the pay date, because “today” would have asked a different question.',
      '**People come back.** Pick the latest period of service before trusting a termination date.'],
  },
  {
    id: 'chain',
    scene: 'docks',
    client: 'marsh',
    clientName: 'Odile Marsh, Internal Audit',
    title: 'Chain of Command',
    depth: 'Deep water',
    teaches: 'CONNECT BY, organisation trees, tree versions, reporting lines',
    brief: [
      'Odile Marsh does internal audit at Harlan Quay. She has a voice like a filing cabinet closing and I have never known her to be wrong. She put two invoices on my desk and squared off the edges.',
      '“Eleven thousand for damaged fish,” she said. “Approved in Customer Claims. Paid in Accounts Payable. Then the same again in July. And August.”',
      '“Was the fish damaged?”',
      '“There was no fish.”',
      'Every payment that size is meant to climb the ladder until it meets somebody with enough authority to say no. This one never met anybody. I wanted to see the ladder.',
    ],
    params: [{ name: 'P_PERSON_NUMBER', type: 'text', values: { main: witness('main'), alt: witness('alt') }, note: 'A cold store hand who saw no fish' }],
    questions: [
      {
        key: 'chain.version',
        title: 'Two maps',
        text: ['Every firm has a chart of who sits under what. Harlan Quay has two: the live one, and a reorganisation somebody drew up over a long lunch and never got approved. Only one is true.',
          '`FND_TREE_VERSION_VL` lists them. Show the version ID and name of the one whose status is **ACTIVE**.'],
        columns: ['tree version ID', 'tree version name'],
        hints: ['It’s one table and one test.',
          'The column to test is `STATUS`.',
          'End with `WHERE status = \'ACTIVE\'`.'],
        answer: `SELECT tree_version_id, tree_version_name
FROM   fnd_tree_version_vl
WHERE  status = 'ACTIVE'`,
        traps: [`SELECT tree_version_id, tree_version_name FROM fnd_tree_version_vl`],
        after: 'The other one was marked as a draft. Nobody had thrown it away, though. People keep the maps they wish were true.',
      },
      {
        key: 'chain.nodes',
        title: 'Boxes and lines',
        text: ['The chart itself is in `PER_ORG_TREE_NODE`. Each row is one box: its own number, and the number of the box above it.',
          'Show each box’s number and its parent’s number, for the **active** version only. Don’t type the version ID in. Join to the versions table and let the status choose.'],
        columns: ['box number (PK1_START_VALUE)', 'parent number (PARENT_PK1_VALUE)'],
        hints: ['The two tables join on `TREE_VERSION_ID`.',
          'The other test is `ftv.status = \'ACTIVE\'`.',
          'Show `node.pk1_start_value` and `node.parent_pk1_value`.'],
        answer: `SELECT node.pk1_start_value, node.parent_pk1_value
FROM   fnd_tree_version_vl ftv, per_org_tree_node node
WHERE  node.tree_version_id = ftv.tree_version_id
AND    ftv.status = 'ACTIVE'`,
        traps: [`SELECT node.pk1_start_value, node.parent_pk1_value FROM fnd_tree_version_vl ftv, per_org_tree_node node WHERE ftv.status = 'ACTIVE'`],
        after: 'Eighteen boxes. One of them, number 100, had nothing above it but weather.',
      },
      {
        key: 'chain.names',
        title: 'Names on the boxes',
        text: ['Those box numbers are department numbers, but there’s a catch. The chart stores them as **text**, and the departments table stores them as **numbers**. They won’t shake hands until you convert one.',
          'Show each box’s department **name** and its parent’s number, for the active version, using the names in force today.'],
        columns: ['organisation name', 'parent number'],
        hints: ['Add `HR_ALL_ORGANIZATION_UNITS_F_VL` to your last query.',
          'Turn its number into text to match the chart: `TO_CHAR(haou.organization_id) = node.pk1_start_value`.',
          'Departments have dates, so check them against `TRUNC(SYSDATE)`.'],
        answer: `SELECT haou.name, node.parent_pk1_value
FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
WHERE  node.tree_version_id = ftv.tree_version_id
AND    ftv.status = 'ACTIVE'
AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date`,
        traps: [`SELECT haou.name, node.parent_pk1_value FROM fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou WHERE node.tree_version_id = ftv.tree_version_id AND ftv.status = 'ACTIVE' AND TO_CHAR(haou.organization_id) = node.pk1_start_value`],
        after: 'Half of it read like English now. The parents were still just numbers.',
      },
      {
        key: 'chain.outer',
        title: 'Don’t lose the top',
        text: ['Now name the parent instead. The box at the top hasn’t got one, and an ordinary join drops any row it can’t match. You’d lose the one box everybody else answers to.',
          'For the active version, show each box’s number and its **parent’s name**. Keep the top box, with an empty parent.'],
        columns: ['box number (PK1_START_VALUE)', 'parent name'],
        hints: ['Join the departments table to `PARENT_PK1_VALUE` this time.',
          'Put `(+)` after the department’s column, on the side that might have no match: `TO_CHAR(haou.organization_id(+)) = node.parent_pk1_value`.',
          'The date check needs it too, on both columns: `TRUNC(SYSDATE) BETWEEN haou.effective_start_date(+) AND haou.effective_end_date(+)`.'],
        answer: `SELECT node.pk1_start_value, haou.name
FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
WHERE  node.tree_version_id = ftv.tree_version_id
AND    ftv.status = 'ACTIVE'
AND    TO_CHAR(haou.organization_id(+)) = node.parent_pk1_value
AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date(+) AND haou.effective_end_date(+)`,
        traps: [`SELECT node.pk1_start_value, haou.name FROM fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou WHERE node.tree_version_id = ftv.tree_version_id AND ftv.status = 'ACTIVE' AND TO_CHAR(haou.organization_id(+)) = node.parent_pk1_value AND TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date`],
        after: 'Eighteen still, and the top one still there. Miss a single `(+)` and it slips out without a sound.',
      },
      {
        key: 'chain.1',
        title: 'The right map',
        text: ['Now put the two halves together, so that a person could read it.',
          'From the **active** tree version, list every organisation with its parent’s name. The one at the top has no parent. It still belongs on the list.'],
        columns: ['organisation name', 'parent name'],
        hints: ['You’ve written both halves already. One query named the box and the other named its parent.',
          'You need the departments table twice, so give each copy its own alias, such as `child` and `parent`.',
          'The child is an ordinary join. The parent has `(+)` on **every** condition that touches it, including its date check.'],
        answer: `SELECT child.name, parent.name AS parent_name
FROM   fnd_tree_version_vl ftv, per_org_tree_node node,
       hr_all_organization_units_f_vl child, hr_all_organization_units_f_vl parent
WHERE  ftv.status = 'ACTIVE'
AND    node.tree_version_id = ftv.tree_version_id
AND    TO_CHAR(child.organization_id) = node.pk1_start_value
AND    TO_CHAR(parent.organization_id(+)) = node.parent_pk1_value
AND    TRUNC(SYSDATE) BETWEEN child.effective_start_date AND child.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN parent.effective_start_date(+) AND parent.effective_end_date(+)`,
        traps: [`SELECT c.name, p.name FROM fnd_tree_version_vl v, per_org_tree_node n, hr_all_organization_units_f_vl c, hr_all_organization_units_f_vl p WHERE v.status = 'ACTIVE' AND n.tree_version_id = v.tree_version_id AND TO_CHAR(c.organization_id) = n.pk1_start_value AND TO_CHAR(p.organization_id(+)) = n.parent_pk1_value AND SYSDATE BETWEEN c.effective_start_date AND c.effective_end_date AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date`],
        after: 'Eighteen boxes and one of them on top. In the draft, Customer Claims sat under Operations. In the live one it answers to Commercial. Somebody had wanted to move it. I wrote that down.',
      },
      {
        key: 'chain.walk',
        title: 'One step at a time',
        text: ['I took the stairs instead of the lift. You learn more about a building that way.',
          'Put your list of boxes and parents in a `WITH` clause. Then walk it from the top with `CONNECT BY`, and show each box’s number and how far down it is. The top counts as 1.'],
        columns: ['box number', 'level'],
        hints: ['Inside the `WITH`, use your query from “Boxes and lines”. Name its two columns `org_id` and `parent_id` with `AS`.',
          'The walk starts at the top, where there’s no parent: `START WITH parent_id IS NULL`.',
          'Each step goes from a box to the ones below it: `CONNECT BY PRIOR org_id = parent_id`. Show `org_id` and `LEVEL`.'],
        answer: `WITH boxes AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node
  WHERE  node.tree_version_id = ftv.tree_version_id
  AND    ftv.status = 'ACTIVE'
)
SELECT org_id, LEVEL
FROM   boxes
START  WITH parent_id IS NULL
CONNECT BY PRIOR org_id = parent_id`,
        traps: [`SELECT pk1_start_value, LEVEL FROM per_org_tree_node START WITH parent_pk1_value IS NULL CONNECT BY PRIOR pk1_start_value = parent_pk1_value`],
        after: 'Up one flight, along, down another. Every box once, and none of them from the wrong map.',
      },
      {
        key: 'chain.2',
        title: 'How far down',
        text: ['“Names,” said Marsh, without looking up.',
          'Same walk as the last one, but show each organisation’s **name** and how far down it is.'],
        columns: ['organisation name', 'level'],
        hints: ['Only the `WITH` changes. Join the departments table in there and hand over `haou.name` as well.',
          'Here’s the catch: `CONNECT BY` runs **before** the plain `WHERE` filters. Do the joining and filtering inside the `WITH`, so the walk only sees clean rows.',
          'Inside, add `TO_CHAR(haou.organization_id) = node.pk1_start_value` and the date check. Outside, show `name` and `LEVEL`.'],
        answer: `WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
)
SELECT name, LEVEL
FROM   orgs
START  WITH parent_id IS NULL
CONNECT BY PRIOR org_id = parent_id`,
        traps: [`SELECT o.name, LEVEL FROM per_org_tree_node n, hr_all_organization_units_f_vl o, fnd_tree_version_vl v WHERE TO_CHAR(o.organization_id) = n.pk1_start_value AND v.tree_version_id = n.tree_version_id AND v.status = 'ACTIVE' AND SYSDATE BETWEEN o.effective_start_date AND o.effective_end_date START WITH n.parent_pk1_value IS NULL CONNECT BY PRIOR n.pk1_start_value = n.parent_pk1_value`],
        after: 'Four floors deep. The people who load the ships are at the bottom, which will surprise nobody who’s ever loaded a ship.',
      },
      {
        key: 'chain.leaf',
        title: 'The ground floor',
        text: ['Some boxes have other boxes under them. Some just have people.',
          'Walk the active tree from the top again, and list only the organisations with **nothing beneath them**.'],
        columns: ['organisation name'],
        hints: ['Keep the whole of your last query and add one test.',
          '`CONNECT_BY_ISLEAF` is 1 when a row has nothing below it.',
          '`WHERE CONNECT_BY_ISLEAF = 1` goes after `FROM orgs` and before `START WITH`.'],
        answer: `WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
)
SELECT name
FROM   orgs
WHERE  CONNECT_BY_ISLEAF = 1
START  WITH parent_id IS NULL
CONNECT BY PRIOR org_id = parent_id`,
        traps: [`WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
) SELECT name FROM orgs START WITH parent_id IS NULL CONNECT BY PRIOR org_id = parent_id`],
        after: 'That’s where the work gets done. Everything above it is ceiling.',
      },
      {
        key: 'chain.3',
        title: 'The full address',
        text: ['Marsh wanted it in a form she could staple to something: the whole route down, one line each.',
          'Within the active tree, start at **Operations** and give the path to each organisation that has **nothing beneath it**. Put a space, a slash and a space before every name, the first one too, like ` / Operations / Haulage`.'],
        columns: ['organisation name', 'path from Operations'],
        hints: ['`SYS_CONNECT_BY_PATH(name, \' / \')` builds the route. It puts the separator at the front by itself.',
          '`CONNECT_BY_ISLEAF` is 1 when a row has no children.',
          'It’s your last query with `START WITH name = \'Operations\'` and the path as a second column.'],
        answer: `WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
)
SELECT name, SYS_CONNECT_BY_PATH(name, ' / ') AS path
FROM   orgs
WHERE  CONNECT_BY_ISLEAF = 1
START  WITH name = 'Operations'
CONNECT BY PRIOR org_id = parent_id`,
        traps: [`WITH orgs AS (SELECT n.pk1_start_value AS org_id, n.parent_pk1_value AS parent_id, o.name FROM fnd_tree_version_vl v, per_org_tree_node n, hr_all_organization_units_f_vl o WHERE v.status = 'ACTIVE' AND n.tree_version_id = v.tree_version_id AND TO_CHAR(o.organization_id) = n.pk1_start_value AND SYSDATE BETWEEN o.effective_start_date AND o.effective_end_date) SELECT name, SYS_CONNECT_BY_PATH(name, ' / ') FROM orgs START WITH name = 'Operations' CONNECT BY PRIOR org_id = parent_id`],
        after: 'She stapled it to the invoices. It was a good, square staple.',
      },
      {
        key: 'chain.root',
        title: 'Who belongs to whom',
        text: ['Crane, the chief executive, talks about divisions. A division is a box directly under the top, with everything below it.',
          'For every organisation in the active tree except the top one, show its name and the name of the **division** it belongs to. A division belongs to itself.'],
        columns: ['organisation name', 'division name'],
        hints: ['Start the walk at the divisions, not at the top. Then each organisation’s starting point is its division.',
          '`CONNECT_BY_ROOT name` gives the name from the row the walk started at.',
          'The divisions are the boxes whose parent is the top box: `START WITH parent_id = (SELECT org_id FROM orgs WHERE parent_id IS NULL)`.'],
        answer: `WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
)
SELECT name, CONNECT_BY_ROOT name
FROM   orgs
START  WITH parent_id = (SELECT org_id FROM orgs WHERE parent_id IS NULL)
CONNECT BY PRIOR org_id = parent_id`,
        traps: [`WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
) SELECT name, CONNECT_BY_ROOT name FROM orgs START WITH parent_id IS NULL CONNECT BY PRIOR org_id = parent_id`],
        after: 'Four divisions, and every box had found its way home to one of them.',
      },
      {
        key: 'chain.4',
        title: 'Weight of numbers',
        text: ['Crane wanted to know how big each division was. He asked it the way people ask the price of something they’ve already decided to sell.',
          'For each organisation **directly under the top** of the active tree, count the active employees in it and everything below it, today. Main assignments only.'],
        columns: ['division name', 'headcount'],
        hints: ['Your last answer says which division each organisation is in. Put it in a second `WITH` query called `divisions`, and show `org_id` in place of the name.',
          'Join `PER_ALL_ASSIGNMENTS_M` to that. The IDs are text on one side again, so use `TO_CHAR(paam.organization_id) = d.org_id`.',
          'Add the four tests for a real employee and the date check, then count different people and group by division.'],
        answer: `WITH orgs AS (
  SELECT node.pk1_start_value AS org_id, node.parent_pk1_value AS parent_id, haou.name
  FROM   fnd_tree_version_vl ftv, per_org_tree_node node, hr_all_organization_units_f_vl haou
  WHERE  ftv.status = 'ACTIVE'
  AND    node.tree_version_id = ftv.tree_version_id
  AND    TO_CHAR(haou.organization_id) = node.pk1_start_value
  AND    TRUNC(SYSDATE) BETWEEN haou.effective_start_date AND haou.effective_end_date
),
divisions AS (
  SELECT org_id, CONNECT_BY_ROOT name AS division
  FROM   orgs
  START  WITH parent_id = (SELECT org_id FROM orgs WHERE parent_id IS NULL)
  CONNECT BY PRIOR org_id = parent_id
)
SELECT d.division, COUNT(DISTINCT paam.person_id) AS headcount
FROM   divisions d, per_all_assignments_m paam
WHERE  TO_CHAR(paam.organization_id) = d.org_id
AND    ${ACTIVE}
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
GROUP  BY d.division`,
        traps: [`SELECT o.name, COUNT(*) FROM per_all_assignments_m a, hr_all_organization_units_f_vl o WHERE a.organization_id = o.organization_id AND o.name IN ('Operations', 'Finance', 'People and Payroll', 'Commercial') AND a.assignment_type = 'E' AND a.assignment_status_type = 'ACTIVE' AND a.primary_flag = 'Y' AND a.effective_latest_change = 'Y' AND SYSDATE BETWEEN a.effective_start_date AND a.effective_end_date GROUP BY o.name`],
        after: 'Crane read the numbers and said nothing. Then he said, “And everyone in there reports to someone?” I said I’d get back to him.',
      },
      {
        key: 'chain.line',
        title: 'Who answers to whom',
        text: ['Departments are boxes. Approvals go through people. `PER_ASSIGNMENT_SUPERVISORS_F` says who each worker answers to, but it has old rows in it, and project managers too.',
          'Show every worker’s ID and their manager’s ID, as things stand **today**, for the manager type **LINE_MANAGER** only.'],
        columns: ['person ID', 'manager ID'],
        hints: ['It’s one table and two tests.',
          'The first test is on `MANAGER_TYPE`.',
          'The second is the usual date check with `TRUNC(SYSDATE)`.'],
        answer: `SELECT person_id, manager_id
FROM   per_assignment_supervisors_f
WHERE  manager_type = 'LINE_MANAGER'
AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT person_id, manager_id FROM per_assignment_supervisors_f WHERE TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date`],
        after: 'Every line was one rung of a ladder. Now I needed somewhere to stand it.',
      },
      {
        key: 'chain.climb',
        title: 'The first climb',
        text: ['I found a cold store hand who swore there’d been no fish that week, and I asked who a report like that would go to.',
          'Take the worker in `:P_PERSON_NUMBER` and climb the line managers to the top. Show the step and the manager’s ID. The immediate manager is step 1.'],
        columns: ['step', 'manager ID'],
        hints: ['Put your last query in a `WITH` clause called `line`, then climb it with `CONNECT BY`.',
          'You’re going up, so the manager on one row is the worker on the next: `CONNECT BY PRIOR manager_id = person_id`.',
          'You have a person number and need an ID, so look it up: `START WITH person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER)`. Someone can have several rows there, and `MAX` makes sure you get one answer.'],
        answer: `WITH line AS (
  SELECT person_id, manager_id
  FROM   per_assignment_supervisors_f
  WHERE  manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date
)
SELECT LEVEL, manager_id
FROM   line
START  WITH person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER)
CONNECT BY PRIOR manager_id = person_id`,
        traps: [`WITH line AS (
  SELECT person_id, manager_id
  FROM   per_assignment_supervisors_f
  WHERE  manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date
) SELECT LEVEL, manager_id FROM line WHERE person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER) START WITH person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER) CONNECT BY PRIOR manager_id = person_id`],
        after: 'Four rungs. I didn’t know who any of them were yet, but they went all the way up.',
      },
      {
        key: 'chain.5',
        title: 'Up the ladder',
        text: ['Four numbers on a page. Marsh waited for me to notice what was missing.',
          'Same climb, but put **names** to the managers: person number and global name as they stand today. Sort it by step, with the immediate manager first.'],
        columns: ['step', 'manager’s person number', 'manager’s display name'],
        hints: ['Put the climb in a second `WITH` query, after a comma, and call `LEVEL` something like `step`.',
          'Then join `PER_ALL_PEOPLE_F` and `PER_PERSON_NAMES_F` to its `manager_id`, because it’s the manager you want to name.',
          'Both tables need a date check, and names need `GLOBAL`. End with `ORDER BY c.step`.'],
        answer: `WITH line AS (
  SELECT pasf.person_id, pasf.manager_id
  FROM   per_assignment_supervisors_f pasf
  WHERE  pasf.manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN pasf.effective_start_date AND pasf.effective_end_date
),
climb AS (
  SELECT LEVEL AS step, manager_id
  FROM   line
  START  WITH person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER)
  CONNECT BY PRIOR manager_id = person_id
)
SELECT c.step, papf.person_number, ppnf.display_name
FROM   climb c, per_all_people_f papf, per_person_names_f ppnf
WHERE  papf.person_id = c.manager_id
AND    ppnf.person_id = c.manager_id
AND    ppnf.name_type = 'GLOBAL'
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date
ORDER  BY c.step`,
        traps: [`SELECT 1, p.person_number, n.display_name FROM per_assignment_supervisors_f s, per_all_people_f p, per_person_names_f n WHERE s.person_id = (SELECT MAX(person_id) FROM per_all_people_f WHERE person_number = :P_PERSON_NUMBER) AND p.person_id = s.manager_id AND n.person_id = s.manager_id AND n.name_type = 'GLOBAL'`],
        after: 'Egan, Stokes, Dunmore, Crane. An honest ladder: every rung there, and somebody standing at the top of it. So why hadn’t the invoices found one like it?',
      },
      {
        key: 'chain.chief',
        title: 'The top rung',
        text: ['Every honest ladder at Harlan Quay ends at the same person. I wanted to find them by the job, not by the name. Names change.',
          'Find the **person ID** of the real, active employee whose job is **Chief Executive** today.'],
        columns: ['person ID'],
        hints: ['Join `PER_ALL_ASSIGNMENTS_M` to `PER_JOBS_F_VL` on `JOB_ID`.',
          'Use the four tests for a real employee, and `pjf.name = \'Chief Executive\'`.',
          'Both tables have dates, so check both.'],
        answer: `SELECT paam.person_id
FROM   per_all_assignments_m paam, per_jobs_f_vl pjf
WHERE  pjf.job_id = paam.job_id
AND    pjf.name = 'Chief Executive'
AND    paam.assignment_status_type = 'ACTIVE'
AND    paam.assignment_type = 'E'
AND    paam.primary_flag = 'Y'
AND    paam.effective_latest_change = 'Y'
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date`,
        traps: [`SELECT paam.person_id FROM per_all_assignments_m paam, per_jobs_f_vl pjf WHERE pjf.job_id = paam.job_id AND pjf.name = 'Division Head'`],
        after: 'One row. There’s only ever room for one up there.',
      },
      {
        key: 'chain.down',
        title: 'Down from the top',
        text: ['You can climb a ladder from the bottom, one person at a time. Or you can stand at the top and look down at everybody at once.',
          'Start at the chief executive and walk **down** the line managers, as they stand today. Show the ID of everyone you reach. Leave out the chief executive.'],
        columns: ['person ID'],
        hints: ['You need two `WITH` queries: `line`, as before, and `chief`, which is your last answer.',
          'Start with the people who answer directly to the chief: `START WITH manager_id = (SELECT person_id FROM chief)`.',
          'You’re going down, so the worker on one row is the manager on the next: `CONNECT BY PRIOR person_id = manager_id`.'],
        answer: `WITH line AS (
  SELECT person_id, manager_id
  FROM   per_assignment_supervisors_f
  WHERE  manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date
),
chief AS (
  SELECT paam.person_id
  FROM   per_all_assignments_m paam, per_jobs_f_vl pjf
  WHERE  pjf.job_id = paam.job_id
  AND    pjf.name = 'Chief Executive'
  AND    paam.assignment_status_type = 'ACTIVE'
  AND    paam.assignment_type = 'E'
  AND    paam.primary_flag = 'Y'
  AND    paam.effective_latest_change = 'Y'
  AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
  AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date
)
SELECT person_id
FROM   line
START  WITH manager_id = (SELECT person_id FROM chief)
CONNECT BY PRIOR person_id = manager_id`,
        traps: [`WITH line AS (
  SELECT person_id, manager_id
  FROM   per_assignment_supervisors_f
  WHERE  manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date
), chief AS (SELECT paam.person_id
  FROM   per_all_assignments_m paam, per_jobs_f_vl pjf
  WHERE  pjf.job_id = paam.job_id
  AND    pjf.name = 'Chief Executive'
  AND    paam.assignment_status_type = 'ACTIVE'
  AND    paam.assignment_type = 'E'
  AND    paam.primary_flag = 'Y'
  AND    paam.effective_latest_change = 'Y'
  AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
  AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date) SELECT person_id FROM line WHERE manager_id = (SELECT person_id FROM chief)`],
        after: 'A lot of people. I counted them, and then I counted the staff, and the two numbers didn’t match. Somebody was working here and answering to nobody.',
      },
      {
        key: 'chain.6',
        title: 'The closed circle',
        text: ['So most lines led up to Crane, and some went up and never arrived. I sat in the dark and thought about where they went instead.',
          'Find every **active worker today**, employee or agency, main assignment, whose line management chain **never reaches the chief executive**. Leave out the chief executive, who answers to nobody and enjoys it.'],
        columns: ['person number', 'display name'],
        hints: ['Your last answer is everyone who’s fine. Put it in a third `WITH` query called `reached`.',
          'Then list active workers with their numbers and names, and use `NOT EXISTS` to drop anyone in `reached`. Use it again to drop the chief.',
          'Employee or agency means `paam.assignment_type IN (\'E\', \'C\')`. The other tests are the usual ones.'],
        answer: `WITH line AS (
  SELECT pasf.person_id, pasf.manager_id
  FROM   per_assignment_supervisors_f pasf
  WHERE  pasf.manager_type = 'LINE_MANAGER'
  AND    TRUNC(SYSDATE) BETWEEN pasf.effective_start_date AND pasf.effective_end_date
),
chief AS (
  SELECT paam.person_id
  FROM   per_all_assignments_m paam, per_jobs_f_vl pjf
  WHERE  pjf.job_id = paam.job_id
  AND    pjf.name = 'Chief Executive'
  AND    ${ACTIVE}
  AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
  AND    TRUNC(SYSDATE) BETWEEN pjf.effective_start_date AND pjf.effective_end_date
),
reached AS (
  SELECT person_id
  FROM   line
  START  WITH manager_id = (SELECT person_id FROM chief)
  CONNECT BY PRIOR person_id = manager_id
)
SELECT papf.person_number, ppnf.display_name
FROM   per_all_assignments_m paam, per_all_people_f papf, per_person_names_f ppnf
WHERE  papf.person_id = paam.person_id
AND    ppnf.person_id = paam.person_id
AND    ppnf.name_type = 'GLOBAL'
AND    paam.assignment_type IN ('E', 'C')
AND    paam.assignment_status_type = 'ACTIVE'
AND    paam.primary_flag = 'Y'
AND    paam.effective_latest_change = 'Y'
AND    TRUNC(SYSDATE) BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date
AND    NOT EXISTS (SELECT 1 FROM reached r WHERE r.person_id = paam.person_id)
AND    NOT EXISTS (SELECT 1 FROM chief c WHERE c.person_id = paam.person_id)`,
        traps: [`SELECT p.person_number, n.display_name FROM per_assignment_supervisors_f a, per_assignment_supervisors_f b, per_all_people_f p, per_person_names_f n WHERE a.manager_id = b.person_id AND b.manager_id = a.person_id AND a.manager_type = 'LINE_MANAGER' AND b.manager_type = 'LINE_MANAGER' AND SYSDATE BETWEEN a.effective_start_date AND a.effective_end_date AND SYSDATE BETWEEN b.effective_start_date AND b.effective_end_date AND p.person_id = a.person_id AND n.person_id = a.person_id AND n.name_type = 'GLOBAL' AND SYSDATE BETWEEN p.effective_start_date AND p.effective_end_date AND SYSDATE BETWEEN n.effective_start_date AND n.effective_end_date`],
        after: 'Two whole teams, cut loose. And in the middle, Mabel Strand of Accounts Payable reporting to Conrad Voss of Customer Claims, who reported to Mabel Strand.',
      },
    ],
    close: ['Since the first of June, everything Voss approved went up to Strand and everything Strand approved went up to Voss. The system asked for a manager’s signature and it always got one. It just never got a different one.',
      'Marsh read it standing up. “A closed circle,” she said. “Tidy.” It was the nearest I ever heard her come to admiration. Then she picked up the phone, and it stopped being tidy.'],
    lessons: ['**`CONNECT BY` runs before ordinary `WHERE` filters.** Clean the data in a `WITH` clause or inline view first, then walk it.',
      '**Filter the tree version by status**, not by a typed-in version name. Names change with every reorganisation, and the query then quietly returns nothing.',
      '**With `(+)`, mark every condition on the optional table**, date checks included. Miss one and you’re back to an inner join.',
      '**ORA-01436 is evidence.** `NOCYCLE` makes it go away, but look at who’s in the loop before you silence it.'],
  },
  {
    id: 'report',
    scene: 'finance',
    client: 'bellamy',
    clientName: 'Osric Bellamy, Finance',
    title: 'The Report That Lied',
    depth: 'Rising tide',
    teaches: 'Reconciling OTBI with BI Publisher, duplicate causes, backdated changes',
    brief: [
      'Two reports were lying on Osric Bellamy’s desk, and one of them was lying in the other sense too. He runs Finance. He had the look of a man who’d been asked a simple question in a meeting.',
      '“How many people work here,” he said. “That was the question. This one comes from OTBI. This one is BI Publisher, written by a contractor who has since found other opportunities. Same company. Same date. Different answers.”',
      '“Which one do you like?”',
      '“I like the one that’s right.” He pushed them across. “There’s a night-shift bonus that goes by headcount. It’s been a good quarter for the night shift.”',
      'Both reports were run for 1 November 2026. I decided to start with the liar.',
    ],
    params: [{ name: 'P_RUN_DATE', type: 'date', values: both(RUN_DATE), note: 'The date both reports claim to describe' }],
    evidence: [
      {
        title: 'OTBI analysis: headcount by department',
        note: 'Workforce Management - Worker Assignment Real Time. Filters: employees, active, primary assignment, as at 1 November 2026. Refreshed today.',
        code: `SELECT "Department"."Department Name", "Worker Assignment"."Head Count"
FROM "Workforce Management - Worker Assignment Real Time"
WHERE "Worker"."System Person Type" = 'Employee' ...`,
      },
      {
        title: 'The contractor’s data set',
        note: 'BI Publisher, as found. It runs. That’s the best thing I can say about it.',
        code: `SELECT haou.name, COUNT(*)
FROM   per_all_assignments_m paam, hr_all_organization_units_f_vl haou
WHERE  paam.organization_id = haou.organization_id
AND    paam.assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    :P_RUN_DATE BETWEEN haou.effective_start_date AND haou.effective_end_date
GROUP  BY haou.name`,
      },
    ],
    questions: [
      {
        key: 'report.rows',
        title: 'The contractor’s rows',
        text: ['The contractor’s query is in the evidence, under this box. It joins, it groups, it counts. Before I argue with a number I like to see what it’s made of.',
          'Show the rows it counts, before any counting: assignments with status **ACTIVE** whose dates cover `:P_RUN_DATE`.'],
        columns: ['person ID', 'assignment number'],
        hints: ['It’s one table, `PER_ALL_ASSIGNMENTS_M`, and two tests.',
          'The date test is the usual one, with `:P_RUN_DATE` where `TRUNC(SYSDATE)` would go.',
          'End with `WHERE assignment_status_type = \'ACTIVE\' AND :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`.'],
        answer: `SELECT person_id, assignment_number
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT person_id, assignment_number FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE'`],
        after: 'Ninety-seven rows. I ran a finger down the person IDs, and it stopped more than once on the same one.',
      },
      {
        key: 'report.two',
        title: 'Rows and people',
        text: ['“A row isn’t a person,” I said. Bellamy wrote it down. It’s the sort of thing people have to hear twice.',
          'Take those same rows and count them two ways: how many **rows** there are, and how many **different people**. The answer is a single line.'],
        columns: ['number of rows', 'number of people'],
        hints: ['Keep both tests from the last question. Only the `SELECT` changes.',
          '`COUNT(*)` counts rows. `COUNT(DISTINCT ...)` counts different values.',
          'Start with `SELECT COUNT(*), COUNT(DISTINCT person_id)`. There’s nothing to group by.'],
        answer: `SELECT COUNT(*), COUNT(DISTINCT person_id)
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT COUNT(*), COUNT(person_id) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`],
        after: 'Ninety-seven rows and eighty-one people. That left sixteen rows with no one new inside them.',
      },
      {
        key: 'report.repeat',
        title: 'Who’s in there twice',
        text: ['Somebody was being counted more than once. More than one somebody.',
          'From the same rows, find each person ID that turns up **more than once**, and how many times.'],
        columns: ['person ID', 'number of rows'],
        hints: ['One line for each person means `GROUP BY person_id`.',
          'To keep only the repeats, test the count with `HAVING`.',
          'After the two usual tests, end with `GROUP BY person_id HAVING COUNT(*) > 1`.'],
        answer: `SELECT person_id, COUNT(*)
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date
GROUP  BY person_id
HAVING COUNT(*) > 1`,
        traps: [`SELECT person_id, COUNT(*) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date GROUP BY person_id`],
        after: 'There they were. But “person 300-and-something” means nothing to a man in Finance.',
      },
      {
        key: 'report.1',
        title: 'Counted twice',
        text: ['“Give me numbers I can look up,” said Bellamy. Person numbers live in `PER_ALL_PEOPLE_F`.',
          'Same question as the last one, but show the **person number** in place of the person ID.'],
        columns: ['person number', 'number of rows'],
        hints: ['Take your last query and join `PER_ALL_PEOPLE_F` on `PERSON_ID`.',
          'Show the person number and group by it too. The `HAVING` stays as it was.',
          '`PER_ALL_PEOPLE_F` has dates as well, so check them against `:P_RUN_DATE`. Forget that and you’ll add duplicates of your own.'],
        answer: `SELECT papf.person_number, COUNT(*) AS row_count
FROM   per_all_assignments_m paam, per_all_people_f papf
WHERE  papf.person_id = paam.person_id
AND    paam.assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    :P_RUN_DATE BETWEEN papf.effective_start_date AND papf.effective_end_date
GROUP  BY papf.person_number
HAVING COUNT(*) > 1`,
        traps: [`SELECT p.person_number, COUNT(*) FROM per_all_assignments_m a, per_all_people_f p WHERE p.person_id = a.person_id AND a.assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN a.effective_start_date AND a.effective_end_date GROUP BY p.person_number HAVING COUNT(*) > 1`],
        after: 'Not one or two, either. The night was young and the list was long.',
      },
      {
        key: 'report.type',
        title: 'The label in the coat',
        text: ['When a room’s too full, you find out who was invited. Every assignment row has a type: `E` for an employee, `C` for a contingent worker, `ET` for employment terms, which is paperwork and not a person at all.',
          'Count the contractor’s rows by **assignment type**.'],
        columns: ['assignment type', 'number of rows'],
        hints: ['Back to one table and the same two tests.',
          'One line for each type means `GROUP BY assignment_type`.',
          'Start with `SELECT assignment_type, COUNT(*)`.'],
        answer: `SELECT assignment_type, COUNT(*)
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date
GROUP  BY assignment_type`,
        traps: [`SELECT assignment_type, COUNT(*) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' GROUP BY assignment_type`],
        after: 'Nine pieces of paperwork and six agency hands, all counted as staff. That explained some of it. It didn’t explain all of it.',
      },
      {
        key: 'report.2',
        title: 'Sorting the crowd',
        text: ['Two more labels to read. One says whether a row was the last change of its day. The other says whether it’s somebody’s main job.',
          'Count the same rows again, this time by assignment type, latest-change flag **and** primary flag together.'],
        columns: ['assignment type', 'latest change flag', 'primary flag', 'number of rows'],
        hints: ['It’s your last query with two more columns.', 'Whatever you show without counting goes in the `GROUP BY` too.', 'End with `GROUP BY assignment_type, effective_latest_change, primary_flag`.'],
        answer: `SELECT assignment_type, effective_latest_change, primary_flag, COUNT(*) AS row_count
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date
GROUP  BY assignment_type, effective_latest_change, primary_flag`,
        traps: [`SELECT assignment_type, effective_latest_change, primary_flag, COUNT(*) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND SYSDATE BETWEEN effective_start_date AND effective_end_date GROUP BY assignment_type, effective_latest_change, primary_flag`],
        after: 'Four kinds of trouble: terms rows dressed up as people, second jobs, changes that were overwritten the same day, and agency workers nobody had asked about. Only one kind in that room belonged in the count.',
      },
      {
        key: 'report.total',
        title: 'One honest number',
        text: ['Now I knew who to throw out. Start with the whole firm, and never mind departments.',
          'How many **employees** really worked here on `:P_RUN_DATE`? Count people whose assignment is active, type `E`, primary, and the latest change of its day.'],
        columns: ['headcount'],
        hints: ['It’s one table and one number.',
          'Keep the contractor’s two tests and add three more: type, primary flag and latest change.',
          'Start with `SELECT COUNT(DISTINCT person_id)`.'],
        answer: `SELECT COUNT(DISTINCT person_id)
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    assignment_type = 'E'
AND    primary_flag = 'Y'
AND    effective_latest_change = 'Y'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT COUNT(DISTINCT person_id) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`],
        after: 'One number, and I’d have put my hat on it. “By department,” said Bellamy. They always want it by department.',
      },
      {
        key: 'report.3',
        title: 'An honest count',
        text: ['So give him departments. This is the report the contractor should have written.',
          'Show the same honest headcount for **each department**, as at `:P_RUN_DATE`. It should agree with the OTBI analysis in the evidence.'],
        columns: ['department name', 'headcount'],
        hints: ['Take your last query and join `HR_ALL_ORGANIZATION_UNITS_F_VL` on `ORGANIZATION_ID`.',
          'Departments have dates too, so check them against `:P_RUN_DATE`.',
          'Show `haou.name` and `COUNT(DISTINCT paam.person_id)`, and group by `haou.name`.'],
        answer: `SELECT haou.name, COUNT(DISTINCT paam.person_id) AS headcount
FROM   per_all_assignments_m paam, hr_all_organization_units_f_vl haou
WHERE  paam.organization_id = haou.organization_id
AND    ${ACTIVE}
AND    :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    :P_RUN_DATE BETWEEN haou.effective_start_date AND haou.effective_end_date
GROUP  BY haou.name`,
        traps: [`SELECT o.name, COUNT(DISTINCT a.person_id) FROM per_all_assignments_m a, hr_all_organization_units_f_vl o WHERE a.organization_id = o.organization_id AND a.assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN a.effective_start_date AND a.effective_end_date AND :P_RUN_DATE BETWEEN o.effective_start_date AND o.effective_end_date GROUP BY o.name`],
        after: 'It matched OTBI to the last clerk. Bellamy almost smiled. Two numbers that agree are the closest thing Finance has to music.',
      },
      {
        key: 'report.case',
        title: 'Counting two ways at once',
        text: ['Bellamy wanted both numbers side by side. You could write two queries. Or you could go through the rows once and keep two tallies.',
          'From the contractor’s rows, count **all of them**, and also count only those of type `E`. The answer is a single line.'],
        columns: ['all rows', 'employee rows'],
        hints: ['Don’t put the `E` test in the `WHERE`, or you’ll lose the other rows from both counts.',
          'A `CASE` inside a `COUNT` counts only the rows that pass its test.',
          'The second column is `COUNT(CASE WHEN assignment_type = \'E\' THEN 1 END)`.'],
        answer: `SELECT COUNT(*), COUNT(CASE WHEN assignment_type = 'E' THEN 1 END)
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`,
        traps: [`SELECT COUNT(*), COUNT(assignment_type) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date`],
        after: 'Two tallies, one pass. It’s how a good barman does it.',
      },
      {
        key: 'report.sides',
        title: 'Side by side',
        text: ['“Now do that for each department,” said Bellamy.',
          'For **each department**, show the contractor’s count of all rows next to the honest count: type `E`, primary flag `Y` and latest change `Y`.'],
        columns: ['department name', 'contractor’s count', 'honest count'],
        hints: ['Join departments on `ORGANIZATION_ID` again and group by the name.',
          'One `CASE` can hold several tests, joined with `AND`.',
          'The honest count is `COUNT(CASE WHEN paam.assignment_type = \'E\' AND paam.primary_flag = \'Y\' AND paam.effective_latest_change = \'Y\' THEN 1 END)`.'],
        answer: `SELECT haou.name, COUNT(*),
       COUNT(CASE WHEN paam.assignment_type = 'E'
                   AND paam.primary_flag = 'Y'
                   AND paam.effective_latest_change = 'Y' THEN 1 END)
FROM   per_all_assignments_m paam, hr_all_organization_units_f_vl haou
WHERE  paam.organization_id = haou.organization_id
AND    paam.assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date
AND    :P_RUN_DATE BETWEEN haou.effective_start_date AND haou.effective_end_date
GROUP  BY haou.name`,
        traps: [`SELECT haou.name, COUNT(*), COUNT(CASE WHEN paam.assignment_type = 'E' THEN 1 END) FROM per_all_assignments_m paam, hr_all_organization_units_f_vl haou WHERE paam.organization_id = haou.organization_id AND paam.assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date AND :P_RUN_DATE BETWEEN haou.effective_start_date AND haou.effective_end_date GROUP BY haou.name`],
        after: 'Some lines matched and some didn’t. Bellamy’s eyes went to the ones that didn’t, the way a tongue goes to a bad tooth.',
      },
      {
        key: 'report.4',
        title: 'The difference',
        text: ['“Leave out the ones that agree,” said Bellamy. “And do the subtraction. I want to read it on the way to the lift.”',
          'For each department where they **differ**, show the contractor’s count, the honest count, and the gap.'],
        columns: ['department name', 'contractor’s count', 'honest count', 'difference'],
        hints: ['Your last query already has both counts. Give each one a name with `AS`, such as `all_rows` and `headcount`.',
          'Put that whole query in brackets after `FROM`. Then a second query around it can use those names like columns.',
          'Outside the brackets, show `all_rows - headcount` as the gap and add `WHERE all_rows <> headcount`.'],
        answer: `SELECT name, all_rows, headcount, all_rows - headcount AS difference
FROM  (SELECT haou.name,
              COUNT(*) AS all_rows,
              COUNT(CASE WHEN paam.assignment_type = 'E'
                          AND paam.primary_flag = 'Y'
                          AND paam.effective_latest_change = 'Y' THEN 1 END) AS headcount
       FROM   per_all_assignments_m paam, hr_all_organization_units_f_vl haou
       WHERE  paam.organization_id = haou.organization_id
       AND    paam.assignment_status_type = 'ACTIVE'
       AND    :P_RUN_DATE BETWEEN paam.effective_start_date AND paam.effective_end_date
       AND    :P_RUN_DATE BETWEEN haou.effective_start_date AND haou.effective_end_date
       GROUP  BY haou.name)
WHERE  all_rows <> headcount`,
        traps: [`SELECT o.name, COUNT(*), COUNT(DISTINCT a.person_id), COUNT(*) - COUNT(DISTINCT a.person_id) FROM per_all_assignments_m a, hr_all_organization_units_f_vl o WHERE a.organization_id = o.organization_id AND a.assignment_status_type = 'ACTIVE' AND :P_RUN_DATE BETWEEN a.effective_start_date AND a.effective_end_date AND :P_RUN_DATE BETWEEN o.effective_start_date AND o.effective_end_date GROUP BY o.name HAVING COUNT(*) <> COUNT(DISTINCT a.person_id)`],
        after: 'He read it on the way to the lift. The doors opened, and he didn’t get in. “I kept a printout of the OTBI one,” he said slowly. “From the second of November. The night shift was smaller.”',
      },
      {
        key: 'report.late',
        title: 'Typed in later',
        text: ['Same report, same as-at date, run on two different days, and two different answers. The past had moved. In Fusion it can: a change typed in today can take effect last month.',
          'Every row remembers when it was typed. Find the assignment rows **keyed after** `:P_RUN_DATE`, and who keyed them.'],
        columns: ['assignment number', 'creation date', 'created by'],
        hints: ['It’s one table and one test. Leave out the usual filters this time.',
          '`CREATION_DATE` is when a row was typed in, and `CREATED_BY` is the login that did it.',
          'End with `WHERE creation_date > :P_RUN_DATE`.'],
        answer: `SELECT assignment_number, creation_date, created_by
FROM   per_all_assignments_m
WHERE  creation_date > :P_RUN_DATE`,
        traps: [`SELECT assignment_number, creation_date, created_by FROM per_all_assignments_m WHERE effective_start_date > :P_RUN_DATE`],
        after: 'A short list, and mostly the same login. Typing something in late is no sin if it starts late too. I needed the ones that reached backwards.',
      },
      {
        key: 'report.5',
        title: 'Yesterday, revised',
        text: ['A row has two clocks. One says when it was typed. The other says when it’s true from. I wanted the rows where they disagreed.',
          'Find the employee assignment rows (latest change, main assignment) that **took effect on or before** `:P_RUN_DATE` but were **keyed after it**.'],
        columns: ['person number', 'effective start date', 'date keyed', 'keyed by'],
        hints: ['Two different clocks: `EFFECTIVE_START_DATE` is when it’s true from, `CREATION_DATE` is when somebody typed it.',
          'You want `effective_start_date <= :P_RUN_DATE` and `creation_date` after it.',
          'Get the person number from `PER_ALL_PEOPLE_F`, with its own date check.'],
        answer: `SELECT papf.person_number, paam.effective_start_date, paam.creation_date, paam.created_by
FROM   per_all_assignments_m paam, per_all_people_f papf
WHERE  papf.person_id = paam.person_id
AND    paam.assignment_type = 'E'
AND    paam.primary_flag = 'Y'
AND    paam.effective_latest_change = 'Y'
AND    paam.effective_start_date <= :P_RUN_DATE
AND    paam.creation_date > :P_RUN_DATE
AND    :P_RUN_DATE BETWEEN papf.effective_start_date AND papf.effective_end_date`,
        traps: [`SELECT p.person_number, a.effective_start_date, a.creation_date, a.created_by FROM per_all_assignments_m a, per_all_people_f p WHERE p.person_id = a.person_id AND a.assignment_type = 'E' AND a.creation_date > :P_RUN_DATE AND :P_RUN_DATE BETWEEN p.effective_start_date AND p.effective_end_date`],
        after: 'One login on every row: RKEMBLE. Rufus Kemble manages the night shift. The bonus goes by headcount.',
      },
      {
        key: 'report.lag',
        title: 'The row before',
        text: ['To know where somebody was moved from, you have to look at the row before. SQL normally sees one row at a time. `LAG` lets it glance over its shoulder.',
          'For **every** assignment row, show the department ID and the **previous** department ID for the same assignment, going by start date and then sequence.'],
        columns: ['assignment number', 'organization ID', 'previous organization ID'],
        hints: ['There’s no `WHERE` at all. You want every row.',
          'It’s `LAG(organization_id) OVER ( ... )`. Inside the second pair of brackets, `PARTITION BY` keeps each assignment separate and `ORDER BY` puts its rows in order.',
          'The third column is `LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date, effective_sequence)`.'],
        answer: `SELECT assignment_number, organization_id,
       LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date, effective_sequence)
FROM   per_all_assignments_m`,
        traps: [`SELECT assignment_number, organization_id, LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date DESC, effective_sequence DESC) FROM per_all_assignments_m`],
        after: 'Most had nothing before them, because they’d never been moved. The first row in any story has no yesterday.',
      },
      {
        key: 'report.moved',
        title: 'Look first, then choose',
        text: ['Now narrow it to the late rows. Order matters here. A `WHERE` throws rows away **before** `LAG` gets to look, and you’d be throwing away the very row it needs.',
          'Do the `LAG` in a `WITH` clause, over every row. Then, outside it, keep only the rows **keyed after** `:P_RUN_DATE`.'],
        columns: ['assignment number', 'previous organization ID', 'organization ID'],
        hints: ['Put your last query inside `WITH history AS ( ... )`, and give the `LAG` column a name, such as `previous_org_id`.',
          'The outer query can only use what the `WITH` hands over, so include `creation_date` in there.',
          'Outside: `SELECT assignment_number, previous_org_id, organization_id FROM history WHERE creation_date > :P_RUN_DATE`.'],
        answer: `WITH history AS (
  SELECT assignment_number, organization_id, creation_date,
         LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date, effective_sequence) AS previous_org_id
  FROM   per_all_assignments_m
)
SELECT assignment_number, previous_org_id, organization_id
FROM   history
WHERE  creation_date > :P_RUN_DATE`,
        traps: [`SELECT assignment_number, LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date, effective_sequence), organization_id FROM per_all_assignments_m WHERE creation_date > :P_RUN_DATE`],
        after: 'The same number kept turning up in the last column: 116. I’d met that number before, on a locker.',
      },
      {
        key: 'report.6',
        title: 'Where they came from',
        text: ['Kemble’s people were real. They just weren’t his. I wanted to know who he’d borrowed them from.',
          'Go back to the rows that reached backwards: employee, main assignment, latest change, effective **on or before** `:P_RUN_DATE` and keyed **after** it. Show the **names** of the department before and the department after.'],
        columns: ['person number', 'previous department', 'new department'],
        hints: ['Keep the `WITH` from your last answer. `SELECT paam.*` inside it hands over every column at once.',
          'Outside it, use the same tests that found the rows that reached backwards, and join `PER_ALL_PEOPLE_F` for the person number.',
          'Then join the departments table twice, once on the previous ID and once on the new one, with a date check on both.'],
        answer: `WITH history AS (
  SELECT paam.*,
         LAG(paam.organization_id) OVER (PARTITION BY paam.assignment_id
             ORDER BY paam.effective_start_date, paam.effective_sequence) AS previous_org_id
  FROM   per_all_assignments_m paam
)
SELECT papf.person_number, was.name AS previous_department, now.name AS new_department
FROM   history h, per_all_people_f papf,
       hr_all_organization_units_f_vl was, hr_all_organization_units_f_vl now
WHERE  papf.person_id = h.person_id
AND    was.organization_id = h.previous_org_id
AND    now.organization_id = h.organization_id
AND    h.assignment_type = 'E'
AND    h.primary_flag = 'Y'
AND    h.effective_latest_change = 'Y'
AND    h.effective_start_date <= :P_RUN_DATE
AND    h.creation_date > :P_RUN_DATE
AND    :P_RUN_DATE BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    :P_RUN_DATE BETWEEN was.effective_start_date AND was.effective_end_date
AND    :P_RUN_DATE BETWEEN now.effective_start_date AND now.effective_end_date`,
        traps: [],
        after: 'He’d taken a body here and a body there, never enough from one place for anyone to feel the draught.',
      },
    ],
    close: ['Kemble said it was a clerical correction. I asked him why a correction would be keyed at the start of November, for the middle of October, the week before the bonus was worked out. He looked at the clock. It didn’t help him. It had two hands and so did the table.',
      'Bellamy threw the contractor’s report in the bin and kept the OTBI one. “So this one told the truth,” he said. I told him it had told the truth both times. It was the truth that had changed. He poured himself a glass of water and drank it like it was something else.'],
    lessons: ['**OTBI applies filters you can’t see in a table.** To match it in BI Publisher, state each one: worker type, status, primary, latest change.',
      '**Count people, not rows**, and find out why rows repeat before you reach for `DISTINCT`. It would have hidden the agency workers completely.',
      '**An as-at date isn’t a snapshot.** Backdated changes rewrite the past, so keep a dated extract of anything you’ll have to defend.',
      '**`LAG` first, filter second.** Analytic functions only see rows that survive the `WHERE` in their own query block.',
      '**On a live system**, expect nearly every worker to have a terms row (`ET` or `CT`), not just a few as here.'],
  },
];
// Easiest first.
const order = ['locker', 'ghost', 'report', 'chain'];
CASES.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

// The OTBI panel shows what a correct count gives, worked out live from the same data.
const report = CASES.find((c) => c.id === 'report');
report.evidence[0].sql = `${report.questions.find((q) => q.key === 'report.3').answer}\nORDER BY 1`;
report.evidence[0].columns = ['Department Name', 'Head Count'];
