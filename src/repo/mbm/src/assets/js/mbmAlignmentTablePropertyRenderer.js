// Copyright (c) 2022 Siemens

/**
 * @module js/mbmAlignmentTablePropertyRenderer
 */
import mbmTableCellRenderer from 'js/mbmTableCellRenderer';
import dataMgmtService from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import eventBus from 'js/eventBus';
import { constants as mbmConstants } from 'js/mbmConstants';
import tableSvc from'js/splmTablePublishedService';
import htmlUtil from 'js/htmlUtils';
import localeService from 'js/localeService';

const ICON_ASSIGNED = 'indicatorAssigned16.svg';
const ICON_OVER_ASSIGNED = 'indicatorMultipleAssignmentsError16.svg';
const ICON_PARTIALLY_ASSIGNED = 'indicatorPartiallyAssignedByDescendants16.svg';
const ICON_FULLY_ASSIGNED = 'indicatorFullyAssignedByDescendants16.svg';
const ICON_PARTIAL_QUANTITY_ASSIGNED = 'indicatorPartialQuantityAssigned16.svg';
const ICON_PARTIAL_QUANTITY_ASSIGNED_RED = 'indicatorPartialQuantityAssignedAndOverassigned16.svg';
const ICON_MISMATCH = 'indicatorMismatch16.svg';
const ICON_INNER_MISMATCH = 'indicatorContainsInnerMismatches16.svg';
const ICON_MISSING = 'indicatorMissingInSource16.svg';
const ICON_MANUFACTURING_REP = 'indicatorHasManufacturingRepresentation16.svg';
const ICON_ASSIGNED_OUTOF_SCOPE = 'indicatorAssignedInOtherScope16.svg';
const ICON_OVER_ASSIGNED_OUTOF_SCOPE = 'indicatorMultipleAssignmentsInOtherScope16.svg';
const ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE = 'indicatorPartialQuantityAssignedInOtherScope16.svg';
const ICON_PARTIALLY_ASSIGNED_OUTOF_SCOPE = 'indicatorPartiallyAssignedByDescendantsInOtherScope16.svg';
const ICON_FULLY_ASSIGNED_OUTOF_SCOPE = 'indicatorFullyAssignedByDescendantsInOtherScope16.svg';
const ICON_MISMATCH_OUTOF_SCOPE = 'indicatorMishmatchInOtherScope16.svg';
const ICON_INNER_MISMATCH_OUTOF_SCOPE = 'indicatorContainsInnerMismatchesInOtherScope16.svg';
const ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT = 'indicatorFullyAndOverAssignedByDescendants16.svg';
const ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT = 'indicatorPartiallyAndOverAssignedByDescendants16.svg';
const ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE = 'indicatorFullyAndOverAssignedByDescendantsInOtherScope16.svg';
const ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE = 'indicatorPartiallyAndOverAssignedByDescendantsInOtherScope16.svg';
const NEW_TAB = '_blank';
const NAVIGATION_PREFIX = '#/';
const MANAGE_WORKPACKAGE_PAGE = 'com.siemens.splm.client.mfg.easyplan/manageWorkPackageNew';
const URL_PARAMS = '?uid=';

const ASSIGNMENT_EBOM_CLICKABLE_STATUS = [ 2, 4, 5, 6, 7, 8, 57, 58, 62, 63, 64, 66, 72, 73, 74, 75, 101, 102, 103, 104, 105, 106, 119 ];
const MISMATCH_MBOM_CLICKABLE_STATUS = [ 2, 6, 8, 58 ];

const configIconSources = {
    assignmentIndication: {
        2: ICON_ASSIGNED,
        4: ICON_ASSIGNED,
        5: ICON_OVER_ASSIGNED,
        6: ICON_OVER_ASSIGNED,
        7: ICON_PARTIAL_QUANTITY_ASSIGNED,
        8: ICON_PARTIAL_QUANTITY_ASSIGNED,
        51: ICON_PARTIALLY_ASSIGNED,
        52: ICON_PARTIALLY_ASSIGNED,
        53: ICON_FULLY_ASSIGNED,
        54: ICON_FULLY_ASSIGNED,
        57: ICON_PARTIAL_QUANTITY_ASSIGNED,
        58: ICON_PARTIAL_QUANTITY_ASSIGNED,
        59: ICON_PARTIAL_QUANTITY_ASSIGNED_RED,
        60: ICON_PARTIAL_QUANTITY_ASSIGNED_RED,
        61: ICON_PARTIAL_QUANTITY_ASSIGNED,
        62: ICON_OVER_ASSIGNED,
        63: ICON_ASSIGNED,
        64: ICON_OVER_ASSIGNED,
        65: ICON_PARTIAL_QUANTITY_ASSIGNED,
        66: ICON_ASSIGNED,
        70: ICON_PARTIAL_QUANTITY_ASSIGNED,
        71: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        72: ICON_OVER_ASSIGNED_OUTOF_SCOPE,
        73: ICON_ASSIGNED_OUTOF_SCOPE,
        74: ICON_ASSIGNED_OUTOF_SCOPE,
        75: ICON_OVER_ASSIGNED_OUTOF_SCOPE,
        76: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        77: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        78:ICON_PARTIAL_QUANTITY_ASSIGNED_RED,
        101:ICON_ASSIGNED_OUTOF_SCOPE,
        102:ICON_ASSIGNED_OUTOF_SCOPE,
        103: ICON_OVER_ASSIGNED_OUTOF_SCOPE,
        104: ICON_OVER_ASSIGNED_OUTOF_SCOPE,
        105: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        106: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        107: ICON_PARTIALLY_ASSIGNED_OUTOF_SCOPE,
        108: ICON_FULLY_ASSIGNED_OUTOF_SCOPE,
        109: ICON_PARTIALLY_ASSIGNED_OUTOF_SCOPE,
        110: ICON_FULLY_ASSIGNED_OUTOF_SCOPE,
        111: ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT,
        112: ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT,
        113: ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE,
        114: ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE,
        115: ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT,
        116: ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT,
        117: ICON_FULLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE,
        118: ICON_PARTIALLY_ASSIGNED_WITH_OVERASSIGNMENT_OUTOF_SCOPE,
        119: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        120: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        121: ICON_PARTIAL_QUANTITY_ASSIGNED,
        122: ICON_PARTIAL_QUANTITY_ASSIGNED,
        123: ICON_PARTIAL_QUANTITY_ASSIGNED,
        124: ICON_PARTIAL_QUANTITY_ASSIGNED,
        125: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        126: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        127: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE,
        128: ICON_PARTIAL_QUANTITY_ASSIGNED_OUTOF_SCOPE
    },
    mismatchIndication: {
        2: ICON_MISMATCH,
        6: ICON_MISMATCH,
        8: ICON_MISMATCH,
        52: ICON_INNER_MISMATCH,
        54: ICON_INNER_MISMATCH,
        58: ICON_MISMATCH,
        59: ICON_INNER_MISMATCH,
        61: ICON_INNER_MISMATCH,
        62: ICON_INNER_MISMATCH,
        63: ICON_INNER_MISMATCH,
        70: ICON_INNER_MISMATCH,
        74: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        75: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        76: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        78: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        101: ICON_MISMATCH_OUTOF_SCOPE,
        104: ICON_MISMATCH_OUTOF_SCOPE,
        106: ICON_MISMATCH_OUTOF_SCOPE,
        109: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        110: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        115: ICON_INNER_MISMATCH,
        116: ICON_INNER_MISMATCH,
        117: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        118: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        120: ICON_MISMATCH_OUTOF_SCOPE,
        123: ICON_INNER_MISMATCH,
        124: ICON_INNER_MISMATCH,
        127: ICON_INNER_MISMATCH_OUTOF_SCOPE,
        128: ICON_INNER_MISMATCH_OUTOF_SCOPE
    },
    mismatchOrMissingIndication: {
        1: ICON_MISSING,
        2: ICON_MISMATCH,
        6: ICON_MISMATCH,
        8: ICON_MISMATCH,
        55: ICON_INNER_MISMATCH,
        58: ICON_MISMATCH,
        63: ICON_INNER_MISMATCH,
        67: ICON_INNER_MISMATCH,
        68: ICON_INNER_MISMATCH,
        69: ICON_INNER_MISMATCH
    }
};

/**
 * Calls methods to get icon image source and icon element. Appends it to the container element. Also triggers events for the click of the icon.
 *
 * @param {Object} vmo the vmo for the cell
 * @param {DOMElement} containerElement containerElement
 * @param {Object} columnName the column associated with the cell
 * @param {String} tooltip tooltip names from prpertyRendererTemplates
 *
 */
function getAssignmentIndicationRenderer( vmo, containerElement, columnName, tooltip ) {
    let status = vmo.compareStatus;
    if( configIconSources.assignmentIndication.hasOwnProperty( status ) ) {
        let iconSource = configIconSources[ columnName ][ status ];
        let contextObject = {
            vmo: vmo,
            status: status
        };
        if( status === 57 || status === 58 || status === 105 || status === 106 || status === 120 ) {
            let uids =  vmo.targetInfo ? vmo.targetInfo.map( trg=>trg.uid ) : [];
            dataMgmtService.loadObjects( uids ).then( function() {
                let assignedObjets = cdm.getObjects( uids );
                dataMgmtService.getProperties( uids, [ 'awb0Quantity' ] ).then( function() {
                    assignedObjets = cdm.getObjects( uids );
                    let assignedQuantity = 0;
                    for( let i = 0; i < assignedObjets.length; i++ ) {
                        assignedQuantity += isNaN( parseInt( assignedObjets[ i ].props.awb0Quantity.dbValues[ 0 ] ) ) ? 1 : parseInt( assignedObjets[ i ].props.awb0Quantity.dbValues[
                            0 ] );
                    }
                    let quantityInfo = {
                        totalQuantity: isNaN( parseInt( vmo.props.awb0Quantity.dbValues[ 0 ] ) ) ? 1 : parseInt( vmo.props.awb0Quantity.dbValues[ 0 ] ),
                        assignedQuantity: assignedQuantity
                    };
                    contextObject.quantityInfo = quantityInfo;
                    let callbackApi = getCallbackApi( mbmConstants.EBOM_CONTEXT, vmo, 'mbm.assignmentClickEvent' );
                    mbmTableCellRenderer.updateIconCellElement( contextObject, 'MbmCellIcon', iconSource, containerElement, columnName, 'AssignmentTooltip', null, callbackApi );
                } );
            } );
        } else {
            let callbackApi =  ASSIGNMENT_EBOM_CLICKABLE_STATUS.indexOf( status ) > -1 ? getCallbackApi( mbmConstants.EBOM_CONTEXT, vmo, 'mbm.assignmentClickEvent' ) : null;
            mbmTableCellRenderer.updateIconCellElement( contextObject, 'MbmCellIcon', iconSource, containerElement, columnName, 'AssignmentTooltip', null, callbackApi );
        }
    }
}

/**
 * Calls methods to get icon image source and icon element. Appends it to the container element. Also triggers events for the click of the icon.
 *
 * @param {Object} vmo the vmo for the cell
 * @param {DOMElement} containerElement containerElement
 * @param {Object} columnName the column associated with the cell
 * @param {String} tooltip tooltip names from prpertyRendererTemplates
 *
 */
function getMismatchIndicationRenderer( vmo, containerElement, columnName, tooltip ) {
    let status = vmo.compareStatus;

    if( configIconSources.mismatchIndication.hasOwnProperty( status ) ) {
        let iconSource = configIconSources[ columnName ][ status ];
        let contextObject = {
            vmo: vmo,
            status: status
        };
        mbmTableCellRenderer.updateIconCellElement( contextObject, 'MbmCellIcon', iconSource, containerElement, columnName, 'MismatchTooltip' );
    }
}

/**
 * Calls methods to get icon image source and icon element. Appends it to the container element. Also triggers events for the click of the icon.
 *
 * @param {Object} vmo the vmo for the cell
 * @param {DOMElement} containerElement containerElement
 * @param {Object} columnName the column associated with the cell
 * @param {String} tooltip tooltip names from prpertyRendererTemplates
 *
 */
function getMismatchOrMissingIndicationRenderer( vmo, containerElement, columnName, tooltip ) {
    let status = vmo.compareStatus;
    if( configIconSources.mismatchOrMissingIndication.hasOwnProperty( status ) ) {
        let iconSource = configIconSources[ columnName ][ status ];
        let contextObject = {
            vmo: vmo,
            status: status
        };
        let callbackApi =  MISMATCH_MBOM_CLICKABLE_STATUS.indexOf( status ) > -1 ? getCallbackApi( mbmConstants.MBOM_CONTEXT, vmo, 'mbm.mismatchIconClickEvent' ) : null;
        mbmTableCellRenderer.updateIconCellElement( contextObject, 'MbmCellIcon', iconSource, containerElement, columnName, 'MissingTooltip', null, callbackApi );
    }
}

/**
 *
 * @param {String} contextKey contextKey
 * @param {Object} vmo vmo
 * @param {String} eventName eventName
 * @returns {function} function
 */
function getCallbackApi( contextKey, vmo, eventName ) {
    return function( event ) {
        let eventData = {
            vmo: vmo,
            contextName: contextKey,
            event:event
        };
        eventBus.publish( eventName, eventData );
    };
}

/**
 * Calls methods to get icon image source and icon element for manufacturing represerntation coloumn. Appends it to the container element.
 *
 * @param {Object} vmo the vmo for the cell
 * @param {DOMElement} containerElement containerElement
 * @param {Object} columnName the column associated with the cell
 *
 */
export function getMfgRepresentationRenderer( vmo, containerElement, columnName ) {
    if( vmo && vmo.props && vmo.props.mbm0ManufacturingRepresentations && vmo.props.mbm0ManufacturingRepresentations.dbValues.length > 0 ) {
        let contextObject = {
            mfgRepresentationCount: vmo.props.mbm0ManufacturingRepresentations.dbValues.length
        };
        mbmTableCellRenderer.updateIconCellElement( contextObject, 'MbmCellIcon', ICON_MANUFACTURING_REP, containerElement, columnName, 'MbmMfgRepresentationTooltip' );
    }
}

/**
 * Render fuction for Associated processes cell
 * @param {Object} vmo - vmo
 * @param {DOMElement} containerElement - container element
 * @param {String} columnName - name of column
 */
function getAssociatedProcessesRenderer( vmo, containerElement, columnName ) {
    let textElement = mbmTableCellRenderer.createTitleElement( vmo, columnName );
    containerElement.appendChild( textElement );
}


/**
 * Render fuction for Contained in Workpackage Cells
 * @param {Object} vmo - vmo
 * @param {DOMElement} containerElement - container element
 * @param {String} columnName - name of column
 */
function getContainedInWorkPackagesRenderer( vmo, containerElement, columnName ) {
    if( vmo.props && vmo.props[columnName] ) {
        let cellTitle = [];
        let unorganisedList = htmlUtil.createElement( 'ul', tableSvc.CLASS_TABLE_NON_EDIT_CELL_LIST, tableSvc.CLASS_TABLE_CELL_TOP );
        if( vmo.props[columnName].dbValue && vmo.props[columnName].dbValue.length > 0 ) {
            vmo.props[columnName].dbValue.forEach( ( cc, i ) => {
                let anchorElement = htmlUtil.createElement( 'a' );
                anchorElement.tabIndex = -1;
                anchorElement.href = `${NAVIGATION_PREFIX}${MANAGE_WORKPACKAGE_PAGE}${URL_PARAMS}${cc}`;
                anchorElement.textContent = vmo.props[columnName].displayValues[i];
                anchorElement.target = NEW_TAB;
                anchorElement.classList.add( 'aw-splm-tablePropertyValueLinks' );
                cellTitle.push(vmo.props[columnName].displayValues[i]);
                let listElement = htmlUtil.createElement( 'li', tableSvc.CLASS_TABLE_NON_EDIT_CELL_LIST_ITEM, tableSvc.CLASS_WIDGET_TABLE_CELL_TEXT );
                listElement.appendChild( anchorElement );
                unorganisedList.appendChild( listElement );
            } );
            containerElement.parentElement.title = cellTitle.join(', ');
            containerElement.parentElement.appendChild( unorganisedList );
            containerElement.parentElement.removeChild( containerElement.parentElement.childNodes[0] );
        }
    }
}

/**
 * Render fuction for Contained in Workpackage Header
 * @param {DOMElement} containerElement - container element
 */
function getContainedInWorkPackagesHeaderRenderer( containerElement ) {
    const localTextBundle = localeService.getLoadedText( 'mbmMessages' );
    containerElement.title = localTextBundle.mbc0ContainedInWorkPackagesTooltip;
    containerElement.innerHTML = localTextBundle.mbc0ContainedInWorkPackagesDisplayName;
    containerElement.parentElement.title = localTextBundle.mbc0ContainedInWorkPackagesTooltip;
    containerElement.classList.add( 'aw-splm-tableHeaderCellLabel' );
}

export default {
    getAssignmentIndicationRenderer,
    getMismatchIndicationRenderer,
    getMismatchOrMissingIndicationRenderer,
    getMfgRepresentationRenderer,
    getAssociatedProcessesRenderer,
    getContainedInWorkPackagesRenderer,
    getContainedInWorkPackagesHeaderRenderer
};
