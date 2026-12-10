// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/mcadTempAppSessionService
 *
 * @namespace mcadTempAppSessionService
 */
import mcadStandaloneOpenSvc from 'js/mcadStandaloneOpenService';
import mcadHostOpenSvc from 'js/mcadHostOpenService';
import hostOpenSvc from 'js/hosting/hostOpenService';
import aceBackingObjectProviderService from 'js/aceBackingObjectProviderService';
import soaSvc from 'soa/kernel/soaService';
import appCtxSvc from 'js/appCtxService';
import AwPromiseService from 'js/awPromiseService';

var mcadOpenObjectToOpen = [];
var exports = {};

/**
 * @memberof mcadTempAppSessionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {String} hostType - Type of host we are opening into.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openTempAppSessionInStandaloneMCADAppInAceMode = function( selectedObjects, hostType, openSupportedTypes ) {
    var activeContext = appCtxSvc.getCtx( 'aceActiveContext.context' );
    var modelObject = activeContext.modelObject;
    _getBomlineOfTopLine( modelObject ).then( function( response ) {
        var topLine = response;
        var inputData = {
            sessionsToCreateOrUpdate: [ {
                sessionToCreateOrUpdate: {
                    objectToCreate: {
                        creInp: {
                            boName: 'Fnd0TempAppSession'
                        }
                    }
                },
                productAndConfigsToCreate: [ {
                    structureRecipe: {
                        structureContextIdentifier: {
                            product: {
                                uid: topLine
                            }
                        }
                    }
                } ]
            } ]
        };
        soaSvc.post( 'Cad-2020-01-AppSessionManagement', 'createOrUpdateSavedSession', inputData )
            .then( function( response ) {
                var sessionObject  = [];
                sessionObject[0] = response.sessionOutputs[0].sessionObject;
                openSessionInStandaloneMCADAppInAceMode( sessionObject, selectedObjects, hostType, openSupportedTypes );
            } );
    } );
};

/**
 * Async function to get the backing object's for input viewModelObject's.
 * viewModelObject's should be of type Awb0Element.
 * @param {Object} viewModelObjects - of type Awb0Element
 * @return {Promise} A Promise that will be resolved with the requested backing object's when the data is available.
 *
 */
let _getBomlineOfTopLine = function( modelObject ) {
    let deferred = AwPromiseService.instance.defer();
    aceBackingObjectProviderService.getBackingObjects( [ modelObject ] ).then( function( response ) {
        return deferred.resolve( response[0].uid );
    } );
    return deferred.promise;
};


/**
 * @memberof mcadTempAppSessionService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openTempAppSessionInHostedMCADAppInAceMode = function( selectedObjects, openSupportedTypes ) {
    var activeContext = appCtxSvc.getCtx( 'aceActiveContext.context' );
    var modelObject = activeContext.modelObject;
    _getBomlineOfTopLine( modelObject ).then( function( response ) {
        var topLine = response;
        var inputData = {
            sessionsToCreateOrUpdate: [ {
                sessionToCreateOrUpdate: {
                    objectToCreate: {
                        creInp: {
                            boName: 'Fnd0TempAppSession'
                        }
                    }
                },
                productAndConfigsToCreate: [ {
                    structureRecipe: {
                        structureContextIdentifier: {
                            product: {
                                uid: topLine
                            }
                        }
                    }
                } ]
            } ]
        };
        soaSvc.post( 'Cad-2020-01-AppSessionManagement', 'createOrUpdateSavedSession', inputData )
            .then( function( response ) {
                var sessionObject  = [];
                sessionObject[0] = response.sessionOutputs[0].sessionObject;
                openSessionInHostedMCADAppInAceMode( sessionObject, selectedObjects, openSupportedTypes );
            } );
    } );
};

/**
 * @memberof mcadTempAppSessionService
 *
 * @param {data} data - Collection of {IModelObject} to consider.
 */

export let setCreateInfoForTempSession = function( data ) {
    data.objCreateInfo = {
        createType: 'Fnd0TempAppSession'
    };
};

/**
 * @memberof mcadTempAppSessionService
 *
 * @param {IModelObject} createdWorkingContext - Product Working Context.
 */
export let mapSessionUidToMCADOpenObjectToOpen = function( createdWorkingContext ) {
    mcadOpenObjectToOpen[0] = createdWorkingContext;
};
/**
 * @memberof mcadTempAppSessionService
 *
 * @param {IModelObjectArray} sessionObjects - Collection of {IModelObject} to consider.
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {String} hostType - Type of host we are opening into.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openSessionInStandaloneMCADAppInAceMode = function( sessionObjects, selectedObjects, hostType, openSupportedTypes ) {
    if ( sessionObjects.length > 0 ) {
        var xmlContent = mcadStandaloneOpenSvc.createXMLDocument( sessionObjects, hostType );
        //Post Launcher request in Hidden Form
        mcadStandaloneOpenSvc.postLauncherRequestWithHiddenFields( hostType, xmlContent );
    }else{
        mcadStandaloneOpenSvc.openInStandaloneMCADAppInAceMode( selectedObjects, hostType, openSupportedTypes );
    }
};

/**
 * @memberof mcadTempAppSessionService
 *
 * @param {IModelObjectArray} sessionObjects - Collection of {IModelObject} to consider.
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openSessionInHostedMCADAppInAceMode = function( sessionObjects, selectedObjects, openSupportedTypes ) {
    if ( sessionObjects.length > 0 ) {
        hostOpenSvc.openInHost( sessionObjects );
    }else{
        mcadHostOpenSvc.openInHostAceMode( selectedObjects, openSupportedTypes );
    }
};
export default exports = {
    openTempAppSessionInStandaloneMCADAppInAceMode,
    openTempAppSessionInHostedMCADAppInAceMode,
    setCreateInfoForTempSession,
    mapSessionUidToMCADOpenObjectToOpen,
    openSessionInStandaloneMCADAppInAceMode,
    openSessionInHostedMCADAppInAceMode
};
