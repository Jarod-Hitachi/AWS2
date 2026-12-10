/**
 * @module js/bmx0CostingFields
 */
/** Authoritative costing field metadata. */
export const SCHEMA_VERSION = 'P99_BOM_COSTING_4.0';
export const FIELD_DEFINITIONS = [
  {
    "number": 1,
    "name": "p99_Base_Cost_Timing_Proj",
    "label": "Base Cost Timing",
    "kind": "string",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "maxLength": 128,
    "required": false,
    "sourceProperty": "p99_Base_Cost_Timing"
  },
  {
    "number": 2,
    "name": "p99_cer_MYR",
    "label": "MYR Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_MYR_er"
  },
  {
    "number": 3,
    "name": "p99_cer_USD",
    "label": "USD Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_USD_er"
  },
  {
    "number": 4,
    "name": "p99_cer_JPY",
    "label": "JPY Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_JPY_er"
  },
  {
    "number": 5,
    "name": "p99_cer_THB",
    "label": "THB Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_THB_er"
  },
  {
    "number": 6,
    "name": "p99_cer_IDR",
    "label": "IDR Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_IDR_er"
  },
  {
    "number": 7,
    "name": "p99_cer_SGD",
    "label": "SGD Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_SGD_er"
  },
  {
    "number": 8,
    "name": "p99_cer_CNY",
    "label": "CNY Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_CNY_er"
  },
  {
    "number": 9,
    "name": "p99_cer_EUR",
    "label": "EUR Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_EUR_er"
  },
  {
    "number": 10,
    "name": "p99_cer_KRW",
    "label": "KRW Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_KRW_er"
  },
  {
    "number": 11,
    "name": "p99_cer_PHP",
    "label": "PHP Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_PHP_er"
  },
  {
    "number": 12,
    "name": "p99_cer_INR",
    "label": "INR Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_INR_er"
  },
  {
    "number": 13,
    "name": "p99_cer_VND",
    "label": "VND Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_VND_er"
  },
  {
    "number": 14,
    "name": "p99_cer_TWD",
    "label": "TWD Exchange Rate",
    "kind": "double",
    "group": "Project",
    "exclusive": false,
    "carryover": false,
    "source": "TC_Project",
    "readOnly": true,
    "required": false,
    "sourceProperty": "p99_TWD_er"
  },
  {
    "number": 15,
    "name": "p99_ModelAssign",
    "label": "Model Assigned",
    "kind": "string",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "lov": "projects",
    "exclusiveMustBeBlank": false,
    "maxLength": 128,
    "required": false,
    "lovName": "P99_Models_Projects"
  },
  {
    "number": 16,
    "name": "p99_Cost_Sum_up",
    "label": "Cost Sum up",
    "kind": "boolean",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "required": false
  },
  {
    "number": 17,
    "name": "p99_Supply_Condition",
    "label": "Supply Condition",
    "kind": "string",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "lov": "supplyCondition",
    "maxLength": 128,
    "required": false,
    "lovName": "P99_Supply_Condition_lov"
  },
  {
    "number": 18,
    "name": "p99_Cost_Change_Factor",
    "label": "Cost Change Factor",
    "kind": "string",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "lov": "changeFactor",
    "maxLength": 128,
    "required": true,
    "lovName": "P99_Cost_Change_Factor_lov"
  },
  {
    "number": 19,
    "name": "p99_ECN_ID",
    "label": "ECN ID",
    "kind": "string",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "maxLength": 128,
    "required": false
  },
  {
    "number": 20,
    "name": "p99_Comments",
    "label": "Change Descriptions",
    "kind": "string",
    "group": "Change",
    "exclusive": true,
    "carryover": true,
    "maxLength": 128,
    "required": false
  },
  {
    "number": 21,
    "name": "p99_Cost_Stage",
    "label": "Cost Stage",
    "kind": "string",
    "group": "Commercial",
    "exclusive": true,
    "carryover": true,
    "lov": "costStage",
    "maxLength": 128,
    "required": false,
    "lovName": "P99_Cost_Stage"
  },
  {
    "number": 22,
    "name": "p99_CP_Vendor",
    "label": "Vendor Name",
    "kind": "string",
    "group": "Commercial",
    "exclusive": true,
    "carryover": true,
    "lov": "vendor",
    "suggestive": true,
    "maxLength": 128,
    "required": false,
    "lovName": "P99_CP_Vendor_lov"
  },
  {
    "number": 23,
    "name": "p99_Currency",
    "label": "Currency",
    "kind": "string",
    "group": "Commercial",
    "exclusive": true,
    "carryover": true,
    "lov": "currency",
    "maxLength": 128,
    "required": false,
    "lovName": "P99_Currency_lov"
  },
  {
    "number": 24,
    "name": "p99_TV_With_Tooling_Cost",
    "label": "Target-Val With Tooling Cost",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 25,
    "name": "p99_TV_With_Tool_Cost_RM",
    "label": "Target-Val With Tooling Cost (RM)",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 26,
    "name": "p99_TV_Variable_Cost",
    "label": "Target-Val Variable Cost",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 27,
    "name": "p99_TV_Variable_Cost_RM",
    "label": "Target-Val Variable Cost (RM)",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 28,
    "name": "p99_TV_Tooling_Cost",
    "label": "Target-Val Tooling Cost",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 29,
    "name": "p99_TV_Tool_Cost_RM",
    "label": "Target-Val Tooling Cost (RM)",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 30,
    "name": "p99_TV_Total_Tooling_Cost",
    "label": "Target-Val Total Tooling Cost",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 31,
    "name": "p99_TV_Total_Tool_Cost_RM",
    "label": "Target-Val Total Tooling Cost (RM)",
    "kind": "double",
    "group": "Target-Val",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 32,
    "name": "p99_LVI_With_Tooling_Cost",
    "label": "Int-Est With Tooling Cost",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 33,
    "name": "p99_LVI_With_Tool_Cost_RM",
    "label": "Int-Est With Tooling Cost (RM)",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 34,
    "name": "p99_LVI_Variable_Cost",
    "label": "Int-Est Variable Cost",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 35,
    "name": "p99_LVI_Variable_Cost_RM",
    "label": "Int-Est Variable Cost (RM)",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 36,
    "name": "p99_LVI_Tooling_Cost",
    "label": "Int-Est Tooling Cost",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 37,
    "name": "p99_LVI_Tool_Cost_RM",
    "label": "Int-Est Tooling Cost (RM)",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 38,
    "name": "p99_LVI_Total_Tooling_Cost",
    "label": "Int-Est Total Tooling Cost",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 39,
    "name": "p99_LVI_Total_Tool_Cost_RM",
    "label": "Int-Est Total Tooling Cost (RM)",
    "kind": "double",
    "group": "Int-Est",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 40,
    "name": "p99_LVV_With_Tooling_Cost",
    "label": "Ven-Quote With Tooling Cost",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 41,
    "name": "p99_LVV_With_Tool_Cost_RM",
    "label": "Ven-Quote With Tooling Cost (RM)",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 42,
    "name": "p99_LVV_Variable_Cost",
    "label": "Ven-Quote Variable Cost",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 43,
    "name": "p99_LVV_Variable_Cost_RM",
    "label": "Ven-Quote Variable Cost (RM)",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": true,
    "entry": "manual",
    "required": false
  },
  {
    "number": 44,
    "name": "p99_LVV_Tooling_Cost",
    "label": "Ven-Quote Tooling Cost",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 45,
    "name": "p99_LVV_Tool_Cost_RM",
    "label": "Ven-Quote Tooling Cost (RM)",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 46,
    "name": "p99_LVV_Total_Tooling_Cost",
    "label": "Ven-Quote Total Tooling Cost",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  },
  {
    "number": 47,
    "name": "p99_LVV_Total_Tool_Cost_RM",
    "label": "Ven-Quote Total Tooling Cost (RM)",
    "kind": "double",
    "group": "Ven-Quote",
    "exclusive": true,
    "carryover": false,
    "entry": "manual",
    "required": false
  }
];
export const PROJECT_DEFINITIONS = FIELD_DEFINITIONS.filter(f => f.source === 'TC_Project');
export const INPUT_DEFINITIONS = FIELD_DEFINITIONS.filter(f => !f.source);
export const PROJECT_FIELDS = PROJECT_DEFINITIONS.map(f => f.name);
export const FIELDS = INPUT_DEFINITIONS.map(f => f.name);
export const ALL_FIELDS = FIELD_DEFINITIONS.map(f => f.name);
export const INPUT_START = 6 + PROJECT_FIELDS.length;
export const TECH_START = 6 + ALL_FIELDS.length;
export const MODEL_INDEX = FIELDS.indexOf('p99_ModelAssign');
export const FORM_TYPE = 'P99_CostingForm';
export const FORM_TYPES = [FORM_TYPE];
export function enabled(field, carryover) { return !field.source && (carryover ? field.carryover : field.exclusive) && field.name !== 'p99_ModelAssign'; }
export function blankValues(projectId = '') { return FIELDS.map(name => name === 'p99_ModelAssign' ? projectId : ''); }
export default {FIELD_DEFINITIONS, FIELDS, ALL_FIELDS, SCHEMA_VERSION};
