// Copyright (c) 2024 Siemens

/**
 * Service responsible for managing Change Bom Utilities
 *
 * @module js/Cm1ChangeBomUtils
 */
import aceRestoreBWCStateService from 'js/aceRestoreBWCStateService';

var exports = {};
const INTERACTED_PRODUCT_UIDS = 'interactedProductUids';


export let markECNInteracted = function( subPanelContext ) {
    var listOfInteractedPrducts = sessionStorage.getItem( INTERACTED_PRODUCT_UIDS );
    let isEcnAlreadyInteracted = false;
    if( listOfInteractedPrducts ) {
        isEcnAlreadyInteracted = listOfInteractedPrducts.includes( subPanelContext.openedObject.uid );
    }
    if( !isEcnAlreadyInteracted ) {
        aceRestoreBWCStateService.addInteractedProductToSessionStorage( subPanelContext.openedObject.uid );
    }
};

/**
 * Change bom Service utility
 */
export default exports = {
    markECNInteracted
};
