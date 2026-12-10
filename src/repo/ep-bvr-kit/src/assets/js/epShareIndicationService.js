// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/epShareIndicationService
 */

import epTableCellRenderer from 'js/epTableCellRenderer';
import { includeComponent } from 'js/moduleLoader';
import { renderComponent } from 'js/declReactUtils';
import localeService from 'js/localeService';
import appCtxService from 'js/appCtxService';
import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
const localTextBundle = localeService.getLoadedText( 'FunctionalPlanMessages' );
import { constants as epBvrConstants } from 'js/epBvrConstants';
const TABLE_CELL_IMAGE_VIEW = 'MfeTableCellImage';


/**

 * Renderer for shareIndication column header
 *
 * @param {DOMElement} containerElement - the icon container element
 * @param {String} columnField - column field name
 * @param {Object} tooltip - tooltip object
 * @param {Object} column - column object
 */
export function shareIndicationHeaderRenderer( containerElement, columnField, tooltip, column ) {
    epTableCellRenderer.columnHeaderIndicationRenderer( containerElement, columnField, column );
}

/**
 * Render share Indication on cell.
 *
 * @param {Object} vmo - the vmo for the cell
 * @param {DOMElement} containerElement - the container element
 */
export function rendererForShareIndication( vmo, containerElement ) {
    const isSharingAllowed = appCtxService.getCtx( 'preferences.EP_AllowBOPSharing' );
    if( !containerElement || !isSharingAllowed || isSharingAllowed[0] !== 'true' ) {
        return;
    }
    const isShareIndicationAvailable = epObjectPropertyCacheService.getProperty( vmo.uid, epBvrConstants.IS_SHARED_PROP );
    if( isShareIndicationAvailable[0] === 'TRUE' ) {
        let title = localTextBundle.shareIndicationTitle;
        const props = {
            imageSrc: 'indicatorShared16',
            tooltipView: 'MfeGenericTooltip',
            tooltipData: {
                extendedTooltip: {
                    title,
                    className: 'aw-mfe-tooltipTitle'
                }
            }
        };
        renderComponent( includeComponent( TABLE_CELL_IMAGE_VIEW, props ), containerElement );
    }
}

let exports;
export default exports = {
    shareIndicationHeaderRenderer,
    rendererForShareIndication
};
