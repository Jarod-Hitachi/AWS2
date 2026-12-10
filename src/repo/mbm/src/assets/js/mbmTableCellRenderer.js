// Copyright (c) 2022 Siemens

/**
 * @module js/mbmTableCellRenderer
 */
import { getBaseUrlPath } from 'app';
import { includeComponent } from 'js/moduleLoader';
import { renderComponent } from 'js/declReactUtils';
import tableSvc from 'js/splmTablePublishedService';
import htmlUtil from 'js/htmlUtils';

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
 */
function updateIconCellElement( contextObject, viewName, iconName, parentElement, propName, tooltipViewName, tooltipOptions, callbackApi ) {
    if( viewName !== null && iconName !== null ) {
        let props = {
            iconName: getIconSourcePath( iconName ),
            tooltipViewName: tooltipViewName,
            propName: propName,
            tooltipOptions: tooltipOptions || { placement: 'right' },
            contextObject: contextObject
        };
        let iconComponent = includeComponent( viewName, props );

        let api = function() {
            if( callbackApi ) {
                parentElement.classList.add( 'aw-mbm-clickableCellIcon' );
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

/**
 * Gets icon image source path
 *
 * @param {Object} indicatorFile Indicator file name
 * @return {String} image source
 */
function getIconSourcePath( iconName ) {
    let imagePath = getBaseUrlPath() + '/image/';
    imagePath += iconName;
    return imagePath;
}

export default {
    updateIconCellElement,
    createTitleElement
};
