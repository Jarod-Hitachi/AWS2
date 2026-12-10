// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Contains chnageType  constants
 *
 * @module js/epChangeTypeConstants
 */


export const constants = {
    //IMB(mbom auto)
    EP_CHANGE_TYPE_ADDED: '0',
    EP_CHANGE_TYPE_REMOVED: '1',
    EP_CHANGE_TYPE_UPDATED: '2',
    EP_CHANGE_TYPE_OCCURENCE_UPDATED: '3',
    EP_CHANGE_TYPE_REPLACED: '4',
    EP_CHANGE_TYPE_IMPACT_HANDLED_STATUS : 'EP_CHANGE_TYPE_IMPACT_HANDLED',
    EP_CHANGE_TYPE_ADDED_AND_IMPACT_HANDLED_STATUS : 'EP_CHANGE_TYPE_ADDED_AND_IMPACT_HANDLED',
    EP_CHANGE_TYPE_ADDED_AND_ASSIGNED_STATUS : 'EP_CHANGE_TYPE_ADDED_AND_ASSIGNED',
    EP_CHANGE_TYPE_REMOVED_STATUS : 'EP_CHANGE_TYPE_REMOVED',
    EP_CHANGE_TYPE_ASSIGNED_AND_IMPACT_HANDLED_STATUS : 'EP_CHANGE_TYPE_ASSIGNED_AND_IMPACT_HANDLED',
    EP_CHANGE_TYPE_PV_IMPACTED_STATUS : 'EP_CHANGE_TYPE_PV_IMPACTED',
    EP_CHANGE_TYPE_PV_IMPACT_HANDLED_STATUS : 'EP_CHANGE_TYPE_PV_IMPACT_HANDLED',
    EP_IMPACTED_TEXT: 'Impacted',
    EP_IMPACT_HANDLED_TEXT: 'Impact Handled',
    EP_REVISED_AND_IMPACTED_TEXT : 'Revised and Impacted',
    EP_REVISED_AND_MIS_TEXT : 'Revised and MIS',
    EP_REVISED_AND_IMPACT_HANDLED_TEXT: 'Revised & Impact Handled',
    EP_MISSING_IN_SRC_TEXT: 'Missing In Source'
};

export default { constants };
