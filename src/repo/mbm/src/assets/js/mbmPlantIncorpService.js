/* eslint-disable indent */
// Copyright (c) 2022 Siemens

/**
 * @module js/mbmPlantIncorpService
 */

import appContextService from 'js/appCtxService';
import mbmSaveService from 'js/mbmSaveService';
import { constants as mbmConstants } from 'js/mbmConstants';
import messagingService from 'js/messagingService';
import AwPromiseService from 'js/awPromiseService';
import _ from 'lodash';
var exports = {};

export let createorDeletePlantIncorp = function( mbmContext, sourceObjects, actionType ) {
    let sortPropertyName;
    let sortOrder;
    let mfgReps;
    let activeKey = appContextService.getCtx( 'aceActiveContext.key' );
    let context = appContextService.getCtx( activeKey );
    if( context.hasOwnProperty( 'sortCriteria' ) && context.sortCriteria.length > 0 ) {
        sortPropertyName = context.sortCriteria[ 0 ].fieldName;
        sortOrder = context.sortCriteria[ 0 ].sortDirection;
    } else {
        sortPropertyName = '';
        sortOrder = '';
    }
    let deferred = AwPromiseService.instance.defer();

    mbmSaveService.saveChanges( mbmContext, actionType, sourceObjects, '', mbmConstants.EBOM_CONTEXT, mbmConstants.MBOM_CONTEXT, [ 'false' ], [ sortPropertyName ], [ sortOrder ], mfgReps, false )
    .then( function( result ) {
        if( result.serviceData.hasOwnProperty( 'partialErrors' ) && result.serviceData.partialErrors.length > 0 ) {
            let msg = result.serviceData.partialErrors[0].errorValues[0].message;
            messagingService.showError( msg );
            deferred.reject( msg );
        } else{
            deferred.resolve();
        }
    } );
    return deferred.promise;
};


export default exports = {
    createorDeletePlantIncorp
};

