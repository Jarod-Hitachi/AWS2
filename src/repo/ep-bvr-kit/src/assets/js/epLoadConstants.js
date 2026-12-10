// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/epLoadConstants
 */

'use strict';

export const constants = {

    // LOAD TYPES
    HEADER: 'Header',
    LINE_BALANCING_STATIONS: 'LineBalancingStations',
    TIME_ANALYSIS: 'TimeAnalysis',
    CC: 'CC',
    PRODUCTION_PROGRAM: 'ProductionProgram',
    PRODUCT_VARIANT: 'ProductVariant',
    OPTIONS: 'Options',
    STATION_PLANNING: 'StationPlanning',
    PROCESS_AREA: 'ProcessArea',
    PLANT: 'Plant',
    GET_PROPERTIES: 'getProperties',
    EFFECTIVITY: 'Effectivity',
    WORKFLOW_TEMPLATES: 'WorkflowTemplates',
    ATTACHMENTS: 'Attachments',
    STATION_OPERATIONS: 'StationOperations',
    FUNCTIONAL_PLAN: 'FunctionalPlan',
    ACCOUNTABILITY_CHECK: 'AccountabilityCheck',
    EP_ASSIGNMENT_INDICATION: 'epAssignmentIndication',
    CONFIGURATION: 'Configuration',
    STATION_PRI: 'StationPRI',
    VARIANT_FAMILIES: 'VariantFamilies',
    STATION_TILE: 'StationTile',
    TIME_DISTRIBUTION: 'TimeDistribution',
    GRAPHICS_INFORMATION: 'GraphicsInformation',
    TIME_UNITS: 'TimeUnits',
    ALTERNATIVE_WP_INFO: 'AlternativeWPInformation',
    OBJ_IN_RELATED_PACKAGE: 'ObjectInRelatedPackage',
    DOCUMENT_FILE_TICKET: 'DocumentFileTicket',
    LayoutInfo: 'LayoutInfo',
    FILM_STRIP_PANEL: 'FilmStripPanel',
    WI_EDITOR_DATA: 'GetFullWIData',
    GET_ASSOCIATED_ASSEMBLY: 'GetAssociatedAssembly',
    GET_HIERARCHY: 'GetHierarchy',
    MFG_VALIDATIONS: 'GetMfgValidations',
    EFFECTIVITY_INFO: 'EffectivityInfo',
    GET_OCCURRENCE_TYPE: 'GetOccurrenceTypes',
    SET_DEFAULT_OCC_TYPE: 'MEConsumed',
    FIND_NODE_IN_CONTEXT: 'FindNodeInContext',
    CHANGE_INDICATIONS: 'ChangeIndications',
    PRODUCT_VIEW_CHANGE_INDICATIONS: 'ProductViewChangeIndications',
    PV_UID: 'PVUID',
    ALL: 'ALL',
    MAXIMUM: 'MAXIMUM',
    WEIGHTED: 'WEIGHTED',
    ASSOCIATED_TWIN: 'AssociatedTwin',
    GET_AWB_ELEMENTS: 'GetAwbElements',
    COMMON_EXPAND: 'CommonExpand',
    MBM_UpdateEBOMRevision: 'MbmUpdateEbomRevision',
    EP_CHANGE_SUMMARY: 'CSPChangeSummary',
    GET_UTILIZATION_THRESHOLD_VALUES: 'GetUtilizationThresholdValues',
    GET_WI_DATA: 'GetWIData',
    EP_CHANGE_SUMMARY_PV: 'CSPChangeSummaryPV',


    // Accountability Load Constants
    MISSING_IN_SOURCE: '-1',
    INDICATIONS_OFF: '100',
    SINGLE_CONSUMPTION_IN_SCOPE: '101',
    SINGLE_CONSUMPTION_OUT_OF_SCOPE: '102',
    MULTIPLE_CONSUMPTION_IN_SCOPE: '103',
    MULTIPLE_CONSUMPTION_OUT_OF_SCOPE: '104',
    NET_EFFECTIVITY_MATCH_IN_SCOPE: '105',
    NET_EFFECTIVITY_MATCH_OUT_OF_SCOPE: '106',
    NET_EFFECTIVITY_MISMATCH_IN_SCOPE: '107',
    NET_EFFECTIVITY_MISMATCH_OUT_OF_SCOPE: '108',
    PACKED_ELEMENT_WITH_CONSUMPTION_ONLY: '201',
    PACKED_ELEMENT_WITH_OVER_CONSUMPTION_ONLY: '202',
    PACKED_ELEMENT_WITH_PARTIAL_CONSUMPTION: '203',
    PACKED_ELEMENT_WITH_OVERCONSUMPTION_AND_NOCONSUMPTIONS: '204',
    PACKED_ELEMENT_WITH_CONSUMPTIONS_ONLY_OUT_OF_SCOPE: '205',
    PACKED_ELEMENT_WITH_OVERCONSUMPTIONS_ONLY_OUT_OF_SCOPE: '206',
    PACKED_ELEMENT_WITH_PARTIAL_CONSUMPTIONS_OUT_OF_SCOPE: '207',
    PACKED_ELEMENT_WITH_OVERCONSUMPTIONS_AND_NOCONSUMPTIONS_OUT_OF_SCOPE: '208',
    PACKED_ELEMENT_WITH_NET_EFFECTIVITY_AC_FULL_MATCH: '209',
    PACKED_ELEMENT_WITH_NET_EFFECTIVITY_AC_FULL_MATCH_OUT_OF_SCOPE: '210',
    PACKED_ELEMENT_WITH_NET_EFFECTIVITY_MISMATCH: '211',
    PACKED_ELEMENT_WITH_NET_EFFECTIVITY_MISMATCH_OUT_OF_SCOPE: '212',

    //  AccountabilityCheck response for Allocation Indication
    ALLOCATION_INDICATION_RESPONSE_MAP: {
        0: 'SINGLE_MATCH',
        1: 'MULTIPLE_MATCH',
        2: 'PARTIAL_SINGLE_MATCH',
        6: 'PARTIAL_MULTIPLE_MATCH'
    },

    CHECK_TYPE: 'checkType',
    DATASET_UID: 'datasetUid',
    CURRENT_SCOPE: 'currentScope',
    SOURCE_OBJECT: 'sourceObject',
    TARGET_OBJECT: 'targetObject',
    OBJECT_UID: 'objectUid',
    TYPE: 'type',
    UID: 'uid',

    // product bop plant bop compare constants for AccountabilityMissmatch
    ACCOUNTABILITY_MISMATCH_RESPONSE_MAP: {
        0: 'ELEMENT_IS_ASSIGNED',
        1: 'ELEMENT_IS_MULTIPLE_ASSIGNED',
        2: 'ELEMENT_IS_PARTIAL_MATCH',
        3: 'ELEMENT_NOT_IN_CACHE',
        4: 'ELEMENT_MISSING_IN_TARGET',
        5: 'ELEMENT_HAS_EFFECTIVITY_MISMATCH',
        6: 'ELEMENT_IS_MULTIPLE_PARTIAL_MISMATCH',
        7: 'ELEMENT_IS_MISSING_IN_SOURCE',
        '00':'EP_CHANGE_TYPE_ADDED',
        '01':'Ignored',
        '03': 'PREDECESSOR_MISMATCH',
        '04': 'ACTIVITY_MISMATCH',
        '05': 'ATTACHMENT_MISMATCH',
        '06': 'VARIANTSROLLUP_MISMATCH'
    },
    PRODUCTBOP_PLANTBOP:'ProductBopPlantBop',
    ACCOUNTABILITY_MISMATCH:'AccountabilityMissmatch'
};

export default { constants };
