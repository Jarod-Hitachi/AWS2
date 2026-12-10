// Copyright (c) 2022 Siemens

/**
 * @module js/mbmCnTablePropertyRenderer
 */
import tableSvc from'js/splmTablePublishedService';
import mbmTableCellRenderer from 'js/mbmTableCellRenderer';
import awIconSvc from 'js/awIconService';
import htmlUtil from 'js/htmlUtils';

let exports = {};
/**
 *
 * @param {Object} vmo  view model object
 * @param {Element} containerElem prent element
 * @param {String} column column name
 */
export let getChangeNoticeStatusRenderer = function( vmo, containerElem, column ) {
    if ( vmo.showStatusIndication ) {
        getIndicatorCellRenderer( vmo, containerElem, vmo.activeCN, column, vmo.statusIndicationTooltipViewName );
    }else{
        let emptyEle = htmlUtil.createElement( 'div' );
        containerElem.appendChild( emptyEle );
    }
};

/**
 *
 * @param {Object} vmo  view model object
 * @param {Element} containerElem  parent element
 * @param {String} column column name
 */
export let getChangeNoticeWorkpackageRenderer = function(  vmo, containerElem, column ) {
    //sometimes containerElement doesnot remove previous element ,
    //so need to renove old elemenent if exist and append new element
    let childElems = containerElem.childNodes[0];
    if ( childElems ) {
        containerElem.removeChild( childElems );
    }
    containerElem.classList.add( tableSvc.CLASS_AW_TREE_COMMAND_CELL );
    containerElem.classList.add( 'aw-mbm-cnTableWorkpackageCell' );
    let cellImageContainerElement = htmlUtil.createElement( 'div', tableSvc.CLASS_GRID_CELL_IMAGE );
    let cellImageElement = htmlUtil.createElement( 'img', tableSvc.CLASS_ICON_BASE );
    cellImageElement.src = awIconSvc.getImgURL( vmo );
    cellImageContainerElement.appendChild( cellImageElement );
    containerElem.appendChild( cellImageContainerElement );
    let  textElement = mbmTableCellRenderer.createTitleElement( vmo, column );
    containerElem.appendChild( textElement );

    let tempCol = {
        field:column,

        commandsAnchor:'mbmCnPopupWpNavigate'
    };
    let commandElement = tableSvc.createCellCommandElement( tempCol, vmo, false );
    containerElem.appendChild( commandElement );
};

/**
 *
 * @param {Object} vmo  view model object
 * @param {Element} containerElem  parent element
 * @param {String} column column name
 */
export const getColumnTextRenderer = function( vmo, containerElem, column ) {
    let textElement = mbmTableCellRenderer.createTitleElement( vmo, column );
    containerElem.classList.add( 'aw-mbm-cnTableWorkpackageCell' );
    containerElem.appendChild( textElement );
};

let getIndicatorCellRenderer = function( vmo, containerElem, currentCNObject, columnName, tooltipViewName ) {
    let contextInfo = {
        vmo: vmo,
        ecnInfo: currentCNObject
    };
    let imgSrc = 'indicatorWarning16.svg';
    mbmTableCellRenderer.updateIconCellElement( contextInfo, 'MbmCellIcon', imgSrc, containerElem, columnName, tooltipViewName, null, null );
};

export default exports = {
    getChangeNoticeWorkpackageRenderer,
    getChangeNoticeStatusRenderer,
    getColumnTextRenderer
};
