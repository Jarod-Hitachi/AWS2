// Copyright 2018 Siemens Product Lifecycle Management Software Inc.

/* global define */

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/plantMgmtUtils
 */

import AwPromiseService from 'js/awPromiseService';
import appCtxSvc from 'js/appCtxService';
import lovService from 'js/lovService';
import _ from 'lodash';
import localeService from 'js/localeService';
import mfgNotificationUtils from 'js/mfgNotificationUtils';


/**
    * Add "No Plant Selected" List to values
    * @param {*} data
    * @param {Object} response - response of LOV SOA
    */
function generatePlantsList( data ) {
    let deferedLOV = AwPromiseService.instance.defer();

    let mbc0Plant = appCtxSvc.getCtx( 'userSession.props.mbc0Plant' );
    let userSession = appCtxSvc.getCtx( 'userSession' );

    lovService.getInitialValues( '', deferedLOV, mbc0Plant,
        'Create', userSession, 100, 100, '', '' );

    /**
         * Process response when LOV 'getInitialValues' has been performed.
         */
    return deferedLOV.promise.then( function( response ) {
        if ( response && response.lovValues && response.lovValues.length > 0 ) {
            let emptyPlantString = 'No plant selected';

            //Create an entry for "No plant selected"
            let emptyPlantEntry = JSON.parse( JSON.stringify( response.lovValues[ 0 ] ) );
            emptyPlantEntry.propDisplayValue = emptyPlantString;
            emptyPlantEntry.propInternalValue = '';

            response.lovValues.unshift( emptyPlantEntry );
            return response.lovValues;
        }
        return handleSetPlantError( response );
    }, function( response ) {
        return handleSetPlantError( response );
    } );
}
function handleSetPlantError( response )  {
    let emptyPlantString = 'no plant';

    let emptyPlantEntry = {};
    emptyPlantEntry.propDisplayValue = emptyPlantString;
    emptyPlantEntry.propInternalValue = '';

    if( response.cause.partialErrors.length > 0 ) {
        return [ response.cause.partialErrors ];
    }
    return [ emptyPlantEntry ];
}

/**
    * selected Plant
    * @param {*} eventData inputData
    * @returns {*} retun selected Plant
    */
function selectedPlant( eventData ) {
    return eventData.property.dbValue.propInternalValue;
}
/**
    * selected Plant
    * @param {*} eventData inputData
    * @returns {*} retun selected Plant
    */
function showIntegratedBomMessage() {
    const localTextBundle = localeService.getLoadedText( 'plantMessages' );
    return mfgNotificationUtils.displayConfirmationMessage( localTextBundle.plantBomNoPlantSelectedMessage, localTextBundle.navigateManageWP, localTextBundle.cancel ).then(
        () =>  {
            //On confirm
            return true;
        },
        () => {
            //On cancel
            return false;
        } );
}
export default {
    generatePlantsList,
    selectedPlant,
    showIntegratedBomMessage
};

