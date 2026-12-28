// Standard Oracle Fusion HCM names, cut down to the columns the cases need.
// Types: n number, t text, d date.
export const TABLES = {
  PER_ALL_PEOPLE_F: {
    note: 'One row per person per period. Date-effective, and people stay in it after they leave.',
    columns: [['PERSON_ID', 'n', 'Internal key'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd', '31-DEC-4712 means “until further notice”'],
      ['PERSON_NUMBER', 't', 'The number people quote'], ['START_DATE', 'd', 'First ever start date']],
  },
  PER_PERSON_NAMES_F: {
    note: 'Names. Date-effective, with more than one NAME_TYPE for some people.',
    columns: [['PERSON_ID', 'n'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd'], ['NAME_TYPE', 't', 'GLOBAL is the one reports use; GB is a local variant'],
      ['FIRST_NAME', 't'], ['LAST_NAME', 't'], ['DISPLAY_NAME', 't']],
  },
  PER_PERIODS_OF_SERVICE: {
    note: 'Work relationships. Someone who left and came back has two.',
    columns: [['PERIOD_OF_SERVICE_ID', 'n'], ['PERSON_ID', 'n'], ['PERIOD_TYPE', 't', 'E employee, C contingent worker'], ['DATE_START', 'd'], ['ACTUAL_TERMINATION_DATE', 'd', 'Null while they still work here']],
  },
  PER_ALL_ASSIGNMENTS_M: {
    note: 'The heart of it: who works where, as what, and when. Date-effective, and it can hold several changes on one day.',
    columns: [['ASSIGNMENT_ID', 'n'], ['PERSON_ID', 'n'], ['PERIOD_OF_SERVICE_ID', 'n'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd'],
      ['EFFECTIVE_SEQUENCE', 'n', 'Order of changes made on the same day'], ['EFFECTIVE_LATEST_CHANGE', 't', 'Y on the last change of the day, otherwise N'],
      ['ASSIGNMENT_NUMBER', 't'], ['ASSIGNMENT_TYPE', 't', 'E employee, C contingent, ET employment terms'], ['ASSIGNMENT_STATUS_TYPE', 't', 'ACTIVE, SUSPENDED, INACTIVE'],
      ['SYSTEM_PERSON_TYPE', 't', 'EMP or CWK'], ['PRIMARY_FLAG', 't', 'Y on the main assignment'], ['ORGANIZATION_ID', 'n'], ['JOB_ID', 'n'],
      ['CREATED_BY', 't', 'Login that keyed the row'], ['CREATION_DATE', 'd', 'When it was keyed, not when it takes effect']],
  },
  PER_ASSIGNMENT_SUPERVISORS_F: {
    note: 'Who answers to whom. Date-effective.',
    columns: [['ASSIGNMENT_SUPERVISOR_ID', 'n'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd'], ['ASSIGNMENT_ID', 'n'], ['PERSON_ID', 'n', 'The worker'],
      ['MANAGER_ID', 'n', 'PERSON_ID of the manager'], ['MANAGER_TYPE', 't', 'LINE_MANAGER or PROJECT_MANAGER']],
  },
  HR_ALL_ORGANIZATION_UNITS_F_VL: {
    note: 'Departments and divisions by name. Date-effective: names change.',
    columns: [['ORGANIZATION_ID', 'n'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd'], ['NAME', 't']],
  },
  PER_JOBS_F_VL: {
    note: 'Jobs. Date-effective.',
    columns: [['JOB_ID', 'n'], ['EFFECTIVE_START_DATE', 'd'], ['EFFECTIVE_END_DATE', 'd'], ['JOB_CODE', 't'], ['NAME', 't']],
  },
  PER_ORG_TREE_NODE: {
    note: 'The organisation tree, one row per node per tree version. The keys are text.',
    columns: [['TREE_CODE', 't'], ['TREE_VERSION_ID', 't'], ['PK1_START_VALUE', 't', 'ORGANIZATION_ID of this node, as text'], ['PARENT_PK1_VALUE', 't', 'ORGANIZATION_ID of its parent; null at the top']],
  },
  FND_TREE_VERSION_VL: {
    note: 'Versions of each tree. Only one is live.',
    columns: [['TREE_CODE', 't'], ['TREE_VERSION_ID', 't'], ['TREE_VERSION_NAME', 't'], ['STATUS', 't', 'ACTIVE or DRAFT']],
  },
  XX_PAYROLL_REGISTER: {
    note: 'Evidence, not a Fusion table: the bank’s own list of what was paid.',
    columns: [['PAY_DATE', 'd'], ['PERSON_NUMBER', 't'], ['NET_PAY', 'n'], ['BANK_REF', 't', 'Account the money went to']],
  },
};
