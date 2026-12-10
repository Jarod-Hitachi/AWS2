// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for ep table custom table column cell
 *
 * @module js/epTableCellRenderer
 */

import eventBus from 'js/eventBus';
import { getBaseUrlPath } from 'app';
import { svgString as miscTableHeaderInWorkflow } from 'image/miscTableHeaderInWorkflow16.svg';
import { svgString as miscAssignmentHeader } from 'image/miscAssignmentHeader16.svg';
import { svgString as miscTableHeaderDisplayState } from 'image/miscTableHeaderDisplayState16.svg';
import { svgString as headerCompletion } from 'image/headerCompletion16.svg';
import { svgString as headerMismatch } from 'image/headerMismatch16.svg';
import { svgString as miscTableHeaderHasExternalDependencies } from 'image/miscTableHeaderHasExternalDependencies16.svg';
import { svgString as miscTableHeaderHasExternalOperation } from 'image/miscTableHeaderHasExternalOperation16.svg';
import { svgString as miscTableHeaderShared } from 'image/miscTableHeaderShared16.svg';
import htmlUtil from 'js/htmlUtils';
import tableSvc from 'js/splmTablePublishedService';
import { includeComponent } from 'js/moduleLoader';
import { renderComponent } from 'js/declReactUtils';

/**
 * Create the icon in the cell element
 *
 * @param {String} iconURL - path of image
 * @param {DOMElement} containerElement - the container element
 * @param {Boolean} iconClass - CSS class to add
 */
export function setIconCellElement( iconURL, containerElement, iconClass ) {
    let cellImgElement = containerElement.getElementsByTagName( 'img' );
    if( cellImgElement.length === 0 ) {
        cellImgElement = htmlUtil.createElement( 'img', tableSvc.CLASS_ICON_BASE );
        containerElement.appendChild( cellImgElement );
    } else {
        cellImgElement = cellImgElement[0];
    }
    cellImgElement.src = iconURL;
    cellImgElement.classList.add( ...iconClass );
    return cellImgElement;
}

/**
 * Appends the icon in the cell element
 *
 * @param {String} iconURL - path of image
 * @param {DOMElement} containerElement - the container element
 * @param {Boolean} iconClass - CSS class to add
 */
export function appendIconCellElement( iconURL, containerElement, iconClass ) {
    let cellImgElement = htmlUtil.createElement( 'img', tableSvc.CLASS_ICON_BASE );
    cellImgElement.src = iconURL;
    cellImgElement.classList.add( iconClass );
    containerElement.appendChild( cellImgElement );
}

/**
 * Add click handler to the cell container element
 *
 * @param {DOMElement} vmo - the row object
 * @param {String} eventName - the name of event to publish
 */
export function addClickHandlerToElement( vmo, eventName, element ) {
    if( element ) {
        element.addEventListener( 'click', function( event ) {
            event.stopImmediatePropagation();
            const eventData = {
                vmo: vmo,
                event: event
            };
            eventBus.publish( eventName, eventData );
        } );
    }
}

/**
 * Remove the icon from the cell element
 *
 * @param {DOMElement} containerElement - the container element
 */
export function removeIconCellElement( containerElement ) {
    let cellImgElement = containerElement.getElementsByTagName( 'img' );
    if( containerElement.length > 0 ) {
        containerElement.removeChild( cellImgElement[0] );
    }
}

/**
 * Renderer for column header indications
 *
 * @param {DOMElement} containerElement - the icon container element
 * @param {String} columnField - column field name
 * @param {Object} column - column object
 */
export function columnHeaderIndicationRenderer( containerElement, columnField, column ) {
    const title = typeof column.propertyDisplayName !== 'undefined' && column.propertyDisplayName ? column.propertyDisplayName : column.displayName;
    let icon;
    switch( columnField ) {
        case 'graphicVisibility':
            icon = miscTableHeaderDisplayState;
            break;
        case 'releaseStatusFlag':
            icon = miscTableHeaderInWorkflow;
            break;
        case 'assignmentIndication':
            icon = headerCompletion;
            break;
        case 'missingInSource':
        case 'changeIndication':
            icon = headerMismatch;
            break;
        case 'externalFlowIndication':
            icon = miscTableHeaderHasExternalDependencies;
            break;
        case 'ExternalUsage':
            icon = miscTableHeaderHasExternalOperation;
            break;
        case 'allocationIndication':
            icon = miscAssignmentHeader;
            break;
        case 'shareIndication':
            icon = miscTableHeaderShared;
            break;
        default:
            break;
    }
    renderColumnHeader( containerElement, icon, title );
}

/**
 * renderColumnHeader
 * @param {*} containerElement header element
 * @param {*} icon header icon
 * @param {*} title header title
 */
export function renderColumnHeader( containerElement, icon, title ) {
    const headerContent = document.createElement( 'div' );
    headerContent.className = 'aw-splm-tableCellTop';
    const objectIcon = document.createElement( 'div' );
    objectIcon.className = 'aw-visual-indicator';
    objectIcon.title = title;
    objectIcon.innerHTML = icon;
    headerContent.appendChild( objectIcon );
    containerElement.appendChild( headerContent );
}

/**
 * Creates the Icon container element for tree command cell.
 *
 * @param {Object} contextObject the vmo and other info of  the cell
 * @param {String} viewName icon view name viewName
 * @param {String} iconName iconName
 * @param {DOMElement} parentElement containerElement
 * @param {String} propName internal name of column
 * @param {String} tooltipViewName name of view file
 * @param {String} tooltipOptions This attribute is used to configure placement and flipBehavior for extended Tooltip
 * @param {Function} callbackApi callback function
 * @param {String} clickableCellIconClass - CSS class for clickable cell
 */
function updateIconCellElement( contextObject, viewName, iconName, parentElement, propName, tooltipViewName, tooltipOptions, callbackApi, clickableCellIconClass = '' ) {
    if( viewName !== null && iconName !== null ) {
        let props = {
            imageSrc: getIconSourcePath( iconName ),
            tooltipView: tooltipViewName,
            propName: propName,
            tooltipOptions: tooltipOptions || { placement: 'right' },
            tooltipData: contextObject
        };
        let iconComponent = includeComponent( viewName, props );
        let api = function() {
            if( callbackApi ) {
                parentElement.classList.add( clickableCellIconClass );
                setTimeout( function() {
                    parentElement.onclick = function( event ) {
                        event.preventDefault();
                        event.stopPropagation();
                        callbackApi( event );
                    };
                }, 100 );
            }
        };
        if( parentElement ) {
            renderComponent( iconComponent, parentElement, api );
        }
    }
}

/**
 * Gets icon image source path
 *
 * @param {String} iconName - Indicator file name
 * @return {String} image source
 */
function getIconSourcePath( iconName ) {
    let imagePath = getBaseUrlPath() + '/image/';
    imagePath += iconName;
    return imagePath;
}

/**
 * Creates the title and command container element for tree command cell.
 *
 * @param {Object} vmo the vmo for the cell
 * @param {Object} column the column associated with the cell
 *
 * @returns {DOMElement} title/command container element
 */
export let createTitleElement = function( vmo, column ) {
    let displayName = '';
    if( vmo.props && vmo.props[ column ] && vmo.props[ column ].displayValues.length > 0 ) {
        displayName = vmo.props[ column ].displayValues.reduce( ( appendedName, value ) => {
            return appendedName = appendedName + ', ' + value;
        } );
    }
    var gridCellText = htmlUtil.createElement( 'div', tableSvc.CLASS_WIDGET_TABLE_CELL_TEXT, 'aw-mbm-cellText' );
    gridCellText.innerText = displayName;
    gridCellText.title = displayName;
    return gridCellText;
};

export default {
    setIconCellElement,
    appendIconCellElement,
    addClickHandlerToElement,
    removeIconCellElement,
    columnHeaderIndicationRenderer,
    renderColumnHeader,
    updateIconCellElement,
    createTitleElement,
    getIconSourcePath
};
