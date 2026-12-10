// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/replayPartitionRecipeService
 */
import cdmSvc from 'soa/kernel/clientDataModel';
import appCtxService from 'js/appCtxService';
import messagingService from 'js/messagingService';
import localeSvc from 'js/localeService';

var exports = {};

export let preparePersistDynamicMembersInput = function(productContextInfo) {
    var configurationContext = productContextInfo.props.fgf0ModelConfigContext;
    var inputPartitions = appCtxService.ctx.mselected;

    var configurationContextObj = {
        uid: configurationContext.dbValues[ 0 ],
        type: 'ConfigurationContext'
    };

    var inputs = [];
    for( var index = 0; index < inputPartitions.length; index++ ) {
        var partitionObj = cdmSvc.getObject( inputPartitions[ index ].props.awb0UnderlyingObject.dbValues[ 0 ] );
        if( partitionObj.modelType.typeHierarchyArray.indexOf( 'Ptn0Partition' ) > -1 ) {
            var input = {
                configurationContext: configurationContextObj,
                partition: partitionObj
            };
            inputs.push( input );
        }
    }
    return inputs;
};

var _extractPartitionNameFromError = function( message ) {
    var ss = message.split( '"' );
    return ss[ 3 ];
};

export let processPartialErrors = function( serviceData ) {
    var resource = 'Occmgmt4GFMessages';
    var localTextBundle = localeSvc.getLoadedText( resource );
    var replayPartitionSingleFailed = localTextBundle.replayPartitionSingleFailed;
    var replayPartitionMultipleFailure = localTextBundle.replayPartitionMultipleFailure;
    var errorMessages = [];
    if( serviceData.partialErrors ) {
        if( appCtxService.ctx.mselected.length === 1 ) {
            var messageToExpose = '';
            if( serviceData.partialErrors[ 0 ].errorValues[ 0 ].code === 280009 ) {
                var partitionName = _extractPartitionNameFromError( serviceData.partialErrors[ 0 ].errorValues[ 0 ].message );
                var tmpStr = replayPartitionSingleFailed;
                tmpStr = tmpStr.replace( '{0}', partitionName );
                messageToExpose += tmpStr + '<br/>';
                errorMessages.push( messageToExpose );
                messagingService.showError( messageToExpose );
            }
        }

        if( appCtxService.ctx.mselected.length > 1 ) {
            for( var i = 0; i < serviceData.partialErrors.length; i++ ) {
                var messageToExpose = '';
                if( serviceData.partialErrors[ i ].errorValues[ 0 ].code === 280009 ) {
                    var partitionName = _extractPartitionNameFromError( serviceData.partialErrors[ i ].errorValues[ 0 ].message );
                    var tmpStr = replayPartitionMultipleFailure;
                    tmpStr = tmpStr.replace( '{0}', partitionName );
                    messageToExpose += tmpStr + '<br/>';
                    errorMessages.push( messageToExpose );
                    messagingService.showError( messageToExpose );
                }
            }
        }
    }
    return errorMessages;
};

export default exports = {
    preparePersistDynamicMembersInput,
    processPartialErrors
};
