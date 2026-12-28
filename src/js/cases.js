import { witness, RUN_DATE, PAY_DATE } from './data.js';

const both = (v) => ({ main: v, alt: v });
const ACTIVE = `paam.assignment_status_type = 'ACTIVE'
AND    paam.assignment_type = 'E'
AND    paam.primary_flag = 'Y'
AND    paam.effective_latest_change = 'Y'`;

export const CASES = [
  {
    id: 'ghost',
    scene: 'office',
    client: 'calloway',
    clientName: 'Ines Calloway, People and Payroll',
    title: 'The Ghost on the Payroll',
    depth: 'Shallow water',
    teaches: 'Date-effective joins, active staff, people who come back',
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
        title: 'Everybody on file',
        text: ['I started where you always start, with a list of names. The person table remembers everyone who ever clocked in, and it remembers some of them twice.',
          'List everyone on file **as of today**, once each, with the name reports use.'],
        columns: ['person number', 'display name'],
        hints: ['Both tables are date-effective. `SYSDATE` has to fall between the start and end dates of each one, not just the first.',
          'Some people have two current names. Look at `NAME_TYPE`.',
          'Join `PER_ALL_PEOPLE_F` to `PER_PERSON_NAMES_F` on `PERSON_ID`, keep `NAME_TYPE = \'GLOBAL\'`, and apply `TRUNC(SYSDATE) BETWEEN effective_start_date AND effective_end_date` to both.'],
        answer: `SELECT papf.person_number, ppnf.display_name
FROM   per_all_people_f papf, per_person_names_f ppnf
WHERE  papf.person_id = ppnf.person_id
AND    ppnf.name_type = 'GLOBAL'
AND    TRUNC(SYSDATE) BETWEEN papf.effective_start_date AND papf.effective_end_date
AND    TRUNC(SYSDATE) BETWEEN ppnf.effective_start_date AND ppnf.effective_end_date`,
        traps: [`SELECT papf.person_number, ppnf.display_name FROM per_all_people_f papf, per_person_names_f ppnf WHERE papf.person_id = ppnf.person_id`,
          `SELECT papf.person_number, ppnf.display_name FROM per_all_people_f papf, per_person_names_f ppnf WHERE papf.person_id = ppnf.person_id AND ppnf.name_type = 'GLOBAL' AND SYSDATE BETWEEN papf.effective_start_date AND papf.effective_end_date`],
        after: 'A long list. Being on file and being on the job are different things, and somebody at Harlan Quay was counting on nobody noticing.',
      },
      {
        title: 'Who’s really in the cold',
        text: ['Wilhelmina Stokes manages the cold stores, and she looked at me the way people look at weather. “My day crew? I know every one of them. Check your computer against me.”',
          'List the people who work in **Cold Store Day** today: active, employees rather than agency, main assignment only. Give their job as it’s called now.'],
        columns: ['person number', 'display name', 'job name'],
        hints: ['Four things make a real, current employee row in `PER_ALL_ASSIGNMENTS_M`: status, type, primary flag and latest change. Then the dates.',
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
        title: 'Paid for nothing',
        text: ['The bank keeps its own list: `XX_PAYROLL_REGISTER`. It isn’t a Fusion table. It’s just the truth about where the money went.',
          'For the pay date in `:P_PAY_DATE`, find everyone who was paid but had **no active employee assignment on that date**.'],
        columns: ['person number', 'net pay', 'bank reference'],
        hints: ['You’re looking for something that isn’t there. `NOT EXISTS` was made for that.',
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
      '**The as-at date is a choice.** Q3 used the pay date, because “today” would have asked a different question.',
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
        title: 'The right map',
        text: ['Every firm has a chart of who sits under what. Harlan Quay has two: the live one, and a reorganisation somebody drew up over a long lunch and never got approved. They’re both in the tree table, and only one is true.',
          'From the **active** tree version, list every organisation with its parent’s name. The one at the top has no parent. It still belongs on the list.'],
        columns: ['organisation name', 'parent name'],
        hints: ['`FND_TREE_VERSION_VL` tells you which `TREE_VERSION_ID` is `ACTIVE`.',
          'You need the organisations table twice, once for the child and once for the parent. `PK1_START_VALUE` is text and `ORGANIZATION_ID` is a number, so convert one: `TO_CHAR(haou.organization_id)`.',
          'Outer join the parent. If you use `(+)`, it goes on **every** condition that touches the parent table, including its date check.'],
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
        title: 'How far down',
        text: ['I took the stairs instead of the lift. You learn more about a building that way.',
          'Walk the active tree from the top with `CONNECT BY`. Give each organisation’s name and how far down it is, counting the top as 1.'],
        columns: ['organisation name', 'level'],
        hints: ['The walk goes `START WITH` the node whose parent is null, `CONNECT BY PRIOR` child = parent.',
          'Here’s the catch: `CONNECT BY` runs **before** the plain `WHERE` filters. If you only filter the version in `WHERE`, you’ve already climbed both trees at once.',
          'Pick the version and join the names in an inline view or a `WITH` clause, then run `CONNECT BY` over that clean set.'],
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
        title: 'The full address',
        text: ['Marsh wanted it in a form she could staple to something: the whole route down, one line each.',
          'Within the active tree, start at **Operations** and give the path to each organisation that has **nothing beneath it**. Put a space, a slash and a space before every name, the first one too, like ` / Operations / Haulage`.'],
        columns: ['organisation name', 'path from Operations'],
        hints: ['`SYS_CONNECT_BY_PATH(name, \' / \')` builds the route. It puts the separator at the front by itself.',
          '`CONNECT_BY_ISLEAF` is 1 when a row has no children.',
          'This is Q2 with `START WITH name = \'Operations\'` and `WHERE CONNECT_BY_ISLEAF = 1`.'],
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
        title: 'Weight of numbers',
        text: ['Crane, the chief executive, wanted to know how big each division was. He asked it the way people ask the price of something they’ve already decided to sell.',
          'For each organisation **directly under the top** of the active tree, count the active employees in it and everything below it, today. Main assignments only.'],
        columns: ['division name', 'headcount'],
        hints: ['Every organisation needs to know which division it belongs to. `CONNECT_BY_ROOT name` gives the name you started from.',
          'So start the walk at the divisions rather than at the top: the nodes whose parent is the root.',
          'That gives a list of organisation and division. Join assignments to it on `ORGANIZATION_ID`, with the usual active-employee filters, and count by division.'],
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
        title: 'Up the ladder',
        text: ['Departments are boxes. Approvals go through people. I found a cold store hand who swore there’d been no fish that week, and I asked who a report like that would go to.',
          'Take the worker in `:P_PERSON_NUMBER` and climb the **line management** chain as it stands today, right to the top. The immediate manager is step 1.'],
        columns: ['step', 'manager’s person number', 'manager’s display name'],
        hints: ['`PER_ASSIGNMENT_SUPERVISORS_F` has old rows and project managers in it. Clear those out in an inline view **before** you climb.',
          'You’re going up, so the manager on one row becomes the worker on the next: `CONNECT BY PRIOR manager_id = person_id`.',
          'Start with the row for the worker. Each row’s `MANAGER_ID` is the person you want to name, so join people and names to that.'],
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
        title: 'The closed circle',
        text: ['I sat in the dark with the reporting lines and followed them one at a time. Most went up to Crane. Some went up and never arrived.',
          'Find every **active worker today**, employee or agency, main assignment, whose line management chain **never reaches the chief executive**. Leave out the chief executive, who answers to nobody and enjoys it.'],
        columns: ['person number', 'display name'],
        hints: ['Turn it round. Start at the chief executive and walk **down**: everyone you meet is fine.',
          'The chief executive is the one active employee whose job is `Chief Executive`. Use that, not a typed-in number.',
          'Then list active workers who aren’t in the set you walked. If you climb up instead, you’ll meet ORA-01436, and it’ll be telling you something.'],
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
        title: 'Counted twice',
        text: ['The contractor’s query is in the evidence. It counts assignment rows and calls them people. That’s fine until somebody has two.',
          'Using the contractor’s rules (status `ACTIVE`, dates covering `:P_RUN_DATE`, nothing else), list everyone who gets counted **more than once**, and how many times.'],
        columns: ['person number', 'number of rows'],
        hints: ['Keep the contractor’s filters exactly. You’re reproducing the mistake, not fixing it yet.',
          'Group by person and keep the groups with `HAVING COUNT(*) > 1`.',
          'You need `PER_ALL_PEOPLE_F` for the person number, and it’s date-effective. Forget that and you’ll add duplicates of your own.'],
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
        title: 'Sorting the crowd',
        text: ['When a room’s too full, you find out who was invited. I went through the contractor’s rows and read the label on every coat.',
          'Take the same rows and count them by assignment type, latest-change flag and primary flag.'],
        columns: ['assignment type', 'latest change flag', 'primary flag', 'number of rows'],
        hints: ['One table is enough here. No joins.', 'Same two filters as the contractor, then `GROUP BY` three columns.'],
        answer: `SELECT assignment_type, effective_latest_change, primary_flag, COUNT(*) AS row_count
FROM   per_all_assignments_m
WHERE  assignment_status_type = 'ACTIVE'
AND    :P_RUN_DATE BETWEEN effective_start_date AND effective_end_date
GROUP  BY assignment_type, effective_latest_change, primary_flag`,
        traps: [`SELECT assignment_type, effective_latest_change, primary_flag, COUNT(*) FROM per_all_assignments_m WHERE assignment_status_type = 'ACTIVE' AND SYSDATE BETWEEN effective_start_date AND effective_end_date GROUP BY assignment_type, effective_latest_change, primary_flag`],
        after: 'Four kinds of trouble: terms rows dressed up as people, second jobs, changes that were overwritten the same day, and agency workers nobody had asked about. Only one kind in that room belonged in the count.',
      },
      {
        title: 'An honest count',
        text: ['Now I knew who to throw out.',
          'Write the headcount the way it should have been written: employees only, active, main assignment, last change of the day, by department as at `:P_RUN_DATE`. It should agree with the OTBI analysis in the evidence.'],
        columns: ['department name', 'headcount'],
        hints: ['Take the contractor’s query and add one filter for each kind of trouble you just counted.',
          'Three more filters: `ASSIGNMENT_TYPE = \'E\'`, `PRIMARY_FLAG = \'Y\'`, `EFFECTIVE_LATEST_CHANGE = \'Y\'`.'],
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
        title: 'The difference',
        text: ['“Fine,” said Bellamy. “Now show me where the other one went wrong. Department by department. In one query, so I can read it on the way to the lift.”',
          'For each department where they **differ**, show the contractor’s count, the honest count, and the gap.'],
        columns: ['department name', 'contractor’s count', 'honest count', 'difference'],
        hints: ['You don’t need two queries. Take the contractor’s rows once and count them two ways.',
          '`COUNT` ignores nulls, so `COUNT(CASE WHEN ... THEN 1 END)` counts only the rows that pass a test.',
          'Work out both counts in an inline view, then subtract and filter outside it. A department could have rows and no honest heads, and it should still show up.'],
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
        title: 'Yesterday, revised',
        text: ['Same report, same as-at date, run on two different days, and two different answers. The past had moved. In Fusion it can: a change keyed today can take effect last month.',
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
        title: 'Where they came from',
        text: ['Kemble’s people were real. They just weren’t his. I wanted to know who he’d borrowed them from.',
          'For each of those backdated rows, show the department **before** the change and the department after it.'],
        columns: ['person number', 'previous department', 'new department'],
        hints: ['`LAG(organization_id) OVER (PARTITION BY assignment_id ORDER BY effective_start_date, effective_sequence)` gives the value from the row before.',
          'Work out the `LAG` in an inline view over **all** of the rows, and filter afterwards. Filter first and the previous row is gone before you can look at it.',
          'Then join the organisations table twice, once for each ID, with a date check on both.'],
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
const order = ['ghost', 'report', 'chain'];
CASES.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

// The OTBI panel shows what a correct count gives, worked out live from the same data.
const report = CASES.find((c) => c.id === 'report');
report.evidence[0].sql = `${report.questions[2].answer}\nORDER BY 1`;
report.evidence[0].columns = ['Department Name', 'Head Count'];
