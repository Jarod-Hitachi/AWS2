// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/*global
 define
 */

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/mbmConstants
 */
'use strict';

export const constants = {
    ADD: 'Add',
    KEY_VALUE: 'BOM-BOM',
    UPDATE: 'Update',
    REMOVE: 'Remove',
    MOVE: 'Move',
    SCOPE: 'Scope',
    MBM_CREATEPLANTINCORP: 'createPlantIncorp',
    MBM_DELETE_PLANTINCORP: 'deletePlantIncorp',
    MBM_SPLIT_VIEW: 'splitView.viewKeys',
    MBOM_CONTEXT: 'mbomContext',
    EBOM_CONTEXT: 'ebomContext',
    PROPAGATE: 'Propagate',
    MBM_ACC_SETTINGS: 'MbmAccountabilityCheckSettings',
    MBM_BOMLINE_PROPERTIES: 'MbmBomLineProperties',
    MBM_FOCUS_MODE: 'mbmFocusModeSelected',
    MBM_EBOM_SCOPE_CRITERIA_TYPE: 'MbmShowScopedLinesInEbom',
    MBM_MBOM_SCOPE_CRITERIA_TYPE: 'MbmShowScopedLinesInMbom',
    MBM_ENABLE_FOCUS: 'mbmEnableFocus',
    MBM_MCN_TYPE: 'Epc0MfgCNRevision',
    MBM_SELECTION_CONTAINS_TOP_ELEMENT: 'topElementSelected',
    MBM_SELECTION_CONTAINS_SCOPE_ELEMENT: 'isScopeElementSelected',
    MBM_SELECTION_CONTAINS_DEFINEBOM_TYPE: 'definedBoMTypeElementSelected',
    MBM_ASSIGNMENT_DOMAIN_BOMTYPE_PREF: 'MBMAssignmentDomainMBOMTypes',
    MBM_SELECTION_CONTAINS_PART: 'partSelected',
    MBM_SELECTION_CONTAINS_PARENT_AND_CHILD: 'parentChildSelected',
    MBM_SCOPE_INFO: 'mbmScopeInfo',
    MBM_GREYOUT_LINE_SELECTED: 'isGreyedOutElementSelected',
    MBM_SUBCOTEXT_CHANGE_INFO: 'mbmSubContextChangeInfo',
    MBM_SUBCONTEXT_CHANGE_DETAILS: 'MbmSubContextChangeDetails',
    MBM_NO_ASSIGNMENT_SCOPE: 'NO_ASSIGNMENT_SCOPE',
    MBM_REMOVE_SCOPE: 'removeScope',
    MBM_REMOVE_ALL_SCOPES: 'removeAllScopes',
    MBM_FOCUS_CRITERIA_DISPLAY_VALUE: 'Focus',
    MBM_EBOMFOCUSED_SCOPE_UID: 'focusedScopeUids',
    MBM_SESSION_OUT_LISTENER: 'sessionOutListener',
    MBM_TASKPAGE_CONTEXT: 'taskPageContext',
    MBM_ACE_ACTIVE_CONTEXT: 'aceActiveContext',
    MBM_SPLIT_VIEW_KEY: 'splitView',
    MBM_DETAILS_CONTENT_LAYOUT_PREFERENCE: 'MbmAlignmentPage3DViewerLayout',
    MBM_SELECTED_SCOPE: 'selectedScope',
    MBM_SELECTED_OBJECTS: 'selectedObjects',
    MBM_GREYOUT_ELEMENT_SELECTED: 'greyoutElementSelected',
    MBM_SCOPE_LIST: 'scopeList',
    MBM_TOP_ELEMENT: 'topElement',
    MBM_PRODUCT_CONTEXT_INFO: 'productContextInfo',
    MBM_DETAILS_CONTENT_STATE: 'detailsContentState',
    MBM_VMC: 'vmc',
    MBM_MODIFICATION_PROGRESS: 'modificationInProgress',
    MBM_COMPARE_PROGRESS: 'compareInProgress',
    MBM_PACK_UNPACK_PROGRESS: 'packUnpackInProgress',
    MBM_SHOW_EFFECTIVE_OCC: 'showInEffectiveOcc',
    MBM_SHOW_VARIANT_OCC: 'showInEffectiveOcc',
    MBM_CURRENT_STATE: 'currentState',
    MISMATCH_SELECTED: 'mismatchSelected',
    ASYNCMODE: 'asyncMode',
    PREFERENCES: 'preferences',
    MBM_UNIFIED_INCONTEXT_SEARCH_CONFIG: 'unifiedInContextSearchConfig',
    MBM_ONDEMAND_COMPARE: 'mbmOnDemandCompareInfo',
    MBM_PARTIAL_COMPARE: 'partialComapareInfo',
    MBM_DISABLE_SEARCH_SCOPE: 'disableSearchScope',
    MBM_SELECT_SEARCHSCOPE_CHECKBOX: 'selectSearchScopeCheckbox',
    MBM_SHOW_SEARCHSCOPE_ON_LEAF_NODE: 'showSearchScopeOnleafNode',
    MBM_IMPORT_EXCEL: 'mbmImportExcelInfo',
    MBM_EBOM_MBOM_SELECTION_OPTION: 'mbmMfgRepEbomOption',
    MBM_CHANGE_MANAGEMENT_WITH_CSP: 'MBMChangeManagementWithCSP',
    FOCUS_UNFOCUS_MODE_WITH_3D_ACTIVATED: 'isFocusOrUnfocusModeWith3DActivated',
    ASM_INCLUDED_IN_SELECTION: 'asmIncludedInSelection',
    IS_CLEAR_3D_VIEWER: 'isClear3DViewer',
    MBM_USAGE_ADDRESS:'UsageAddress',
    MBM_POSITION_DESIGNATOR:'PositionDesignator'
};
export default { constants };
