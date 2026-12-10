// Copyright (c) 2021 Siemens

/* global
 define
 */

/**
 * @module js/mbmChangeNoticeService
 */

import awPromiseService from 'js/awPromiseService';
import soaSvc from 'soa/kernel/soaService';
import eventBus from 'js/eventBus';
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
import appCtxSvc from 'js/appCtxService';
import { constants as mbmConstants } from 'js/mbmConstants';
import dataManagementService from 'soa/dataManagementService';
import selectionSvc from 'js/selection.service';
'use strict';

/**
  * Load  workpackages impacted by the current change notice
  * @param {Array} currentECN  current change notice
  * @return {promise} promise of soa response
  */
function loadImpactedWorkPackage( currentECN ) {
    return soaSvc.postUnchecked( 'Query-2014-11-Finder', 'performSearch', getImpactedWorkPackageInput( currentECN ), getPolicyForWorkPackage() ).then( function( response ) {
        let deferred = awPromiseService.instance.defer();
        //check partial error if exists reject it
        if( response.ServiceData && response.ServiceData.partialErrors ) {
            let licenseError = _.find( response.ServiceData.partialErrors[ 0 ].errorValues, function( error ) {
                return error.code === 26025;
            } );
            if( licenseError ) {
                let error = soaSvc.createError( licenseError );
                deferred.reject( error );
            } else {
                let error = soaSvc.createError( response.ServiceData );
                deferred.reject( error );
            }
        }

        let mbmImpactedWpResponse = {
            activeChangeNotice: currentECN
        };
        mbmImpactedWpResponse.totalFound = response.totalFound || 0;
        mbmImpactedWpResponse.impactedWorkPackages = response.searchResults || [];
        deferred.resolve( mbmImpactedWpResponse );
        return deferred.promise;
    }, function( error ) {
        throw soaSvc.createError( error );
    } );
}
/**
  *
  * @param {Object} activeECN  activeECN
  * @param {Object} workPackages work packages impacted by active ecn
  * @return {promise} promise
  */
function initialLoadData( activeECN, workPackages ) {
    let deferred = awPromiseService.instance.defer();
    deferred.resolve( {
        workPackages: workPackages,
        totalFound: workPackages.length
    } );
    return deferred.promise;
}

/**
  *
  * @param {Object} selectedObjects selectedObjects
  * @param {Object} parentSelection parentSelection
  * @returns {promise} promise
  */
function updateSelection( selectedObjects, parentSelection ) {
    _.forEach( selectedObjects, function( selectedObj ) {
        let associatedCNWithWp = selectedObj.props.mbm0AssociatedActiveCNs.dbValues;
        selectedObj.isActiveCnAssociated = associatedCNWithWp.indexOf( parentSelection.uid ) > -1;
    } );
    return selectionSvc.updateSelection( selectedObjects, parentSelection );
}
/**
 *
 * @param {Object} currentCNObject currentCNObject
 * @param {Array} vmos  vmos
 *  @returns {Promise}   promise
 */
function mbmUpdateAdditionalPropertiesInVmo( currentCNObject, vmos ) {
    let deferred = awPromiseService.instance.defer();
    const promises = [];
    if( appCtxSvc.ctx.preferences.EP_SplitChangeNotice && appCtxSvc.ctx.preferences.EP_SplitChangeNotice[ 0 ] === 'MBOM' ) {
        let mcnRevType = getManufacturingChangeNoticeType();
        _.forEach( vmos, function( vmo ) {
            let promise = dataManagementService.getProperties( vmo.props.mbm0AssociatedActiveCNs.dbValues, [ 'CMImplements' ] ).then( function() {
                const selectedObjects = cdm.getObjects( vmo.props.mbm0AssociatedActiveCNs.dbValues );
                let ecnuidsForAssociatedCns = [];
                selectedObjects.forEach( ( contextObject ) => {
                    if( contextObject.props.CMImplements.dbValues.length === 1 ) {
                        ecnuidsForAssociatedCns.push( contextObject.props.CMImplements.dbValues[ 0 ] );
                    }
                } );
                vmo.activeCN = currentCNObject;
                if(  !ecnuidsForAssociatedCns.find( element => element === currentCNObject.uid )  ||
                !vmo.props.mbm0AssociatedActiveCNs.dbValue.find( cnUid => cdm.getObject( cnUid ).modelType.typeHierarchyArray.includes( mcnRevType ) )  ) {
                    vmo.showStatusIndication = true;
                    vmo.statusIndicationTooltipViewName = 'MbmMfgChangeNoticeStatusTooltip';
                }else{
                    vmo.showStatusIndication = false;
                    delete vmo.statusIndicationTooltipViewName;
                }
            } );
            promises.push( promise );
        } );
    }else {
        _.forEach( vmos, function( vmo ) {
            vmo.activeCN = currentCNObject;
            if( vmo.props.mbm0AssociatedActiveCNs.dbValue.indexOf( currentCNObject.uid ) < 0 ) {
                vmo.showStatusIndication = true;
                vmo.statusIndicationTooltipViewName = 'MbmMfgChangeNoticeStatusTooltip';
            }else{
                vmo.showStatusIndication = false;
                delete vmo.statusIndicationTooltipViewName;
            }
        } );
    }
    Promise.all( promises  ).then( function() {
        return deferred.resolve();
    } );
    return deferred.promise;
}

/**
  * Get soa input for workpackages
  * @param {Object} currentECN current change notice object
  * @return {Object} input object of soa
  */
function getImpactedWorkPackageInput( currentECN ) {
    return {
        searchInput: {
            providerName: 'Mbm0ImpactedCCObjProvider',
            searchCriteria: {
                ECNUid: currentECN.uid
            },
            maxToLoad: 50
        }
    };
}

/**
  * Get policy object for workpackage
  * @return {Object} policy object
  */
function getPolicyForWorkPackage() {
    return {
        types: [ {
            name: 'MECollaborationContext',
            properties: [ {
                name: 'object_string'
            },
            {
                name: 'object_name'
            },
            {
                name: 'owning_group'
            },
            {
                name: 'owning_user'
            },
            {
                name: 'mbm0EBOM'
            },
            {
                name: 'mbm0MBOM'
            },
            {
                name: 'mbm0AssociatedActiveCNs'
            }
            ]
        } ]
    };
}

/**
  *Update impact status nad changes of given workpackage
  * @param {Object} activeCN currently open change notice
  * @param {Object} workpackageToUpdate workpackage to update
  * @returns {Promise} Promise
  */
function mbmUpdateChangeNoticeStatus( activeCN, workpackageToUpdate ) {
    return mbmUpdateAdditionalPropertiesInVmo( activeCN, workpackageToUpdate ).then( function() {
        let propsToUpdateEventData = {};
        _.forEach( workpackageToUpdate, function( wp ) {
            propsToUpdateEventData[ wp.uid ] = [ 'cnStatusIndication', 'mbm0AssociatedActiveCNs' ];
        } );

        eventBus.publish( 'viewModelObject.propsUpdated', propsToUpdateEventData );
    } );
}

/**
  * Get the active mcn from all cns
  * @param {Array} activeEcnUids all cns with workpackage
  * @param {Object} selectedWP selected workpackages
  * @param {Object} currentCN currentCN
  * @returns {promise} promise
  */
function filterMCN( activeEcnUids, selectedWP, currentCN ) {
    const createdMcns = activeEcnUids
        .filter( ( uid ) =>  cdm.getObject( uid ).modelType.typeHierarchyArray.includes( getManufacturingChangeNoticeType() ) );
    let activeMcns = [];

    let deferred = awPromiseService.instance.defer();
    if( createdMcns.length > 0 ) {
        dataManagementService.getProperties( createdMcns, [ 'CMImplements', 'CMReferences' ] ).then( function() {
            const selectedObjects = cdm.getObjects( createdMcns );
            let ecnUid = currentCN.uid;
            selectedObjects.forEach( ( contextObject ) => {
                if( contextObject.props.CMImplements.dbValues[ 0 ] === ecnUid && contextObject.props.CMReferences.dbValues[ 0 ] === selectedWP.uid ) {
                    activeMcns.push( contextObject.uid );
                }
                deferred.resolve( activeMcns );
            } );
        } );
    } else{
        deferred.resolve( activeMcns );
    }
    return deferred.promise;
}

/**
  * Get the active mcn from all cns
  * @param {Object} activeEcnUids all cns with workpackage
  */
function getImpactedCN( trackingCN, data ) {
    let trackingCNObj = cdm.getObject( trackingCN );
    let impactecCN = trackingCNObj.props.CMImplements && trackingCNObj.props.CMImplements.dbValues.length > 0 ? trackingCNObj.props.CMImplements.dbValues[ 0 ] : 'error';
    data.trackingCN = trackingCNObj;
    return impactecCN;
}

/**
  * Evaluate the workpackage open condition
  * @param {Object} activeCN current engineering change notice
  * @param {Object} workpackageToOpen cc object to open
  * @param {Object} activemcn activemcn
  * @returns {Object} object
  */
function mbmEvaluateToNavigateWorkpackage( activeCN, workpackageToOpen, activemcn ) {
    let evaluationInfo = {
        ecn: activeCN,
        workpackage: workpackageToOpen
    };
    if( activemcn ) {
        evaluationInfo.mcn = activemcn;
    }
    /*
       if the EP_SplitChangeNotice is mbom , then in that case there will be mcn
       but if the preference is not there , then mcn (trackingcn) will be same as ecn (selected)
       and if the Pref is MBOM and mcn is empty then show error message .
     */
    if( !appCtxSvc.ctx.preferences.EP_SplitChangeNotice ||  appCtxSvc.ctx.preferences.EP_SplitChangeNotice && appCtxSvc.ctx.preferences.EP_SplitChangeNotice[ 0 ] === ''  ) {
        evaluationInfo.mcn = activeCN.uid;
    }

    if( activeCN && workpackageToOpen ) {
        if( workpackageToOpen.props.mbm0AssociatedActiveCNs.dbValues.indexOf( activeCN.uid ) > -1 && activeCN.props.is_modifiable.dbValues[ 0 ] === '1' ) {
            evaluationInfo.status = 'mbmWorkpackageAssociated';
        } else if( workpackageToOpen.props.mbm0AssociatedActiveCNs.dbValues.indexOf( activeCN.uid ) < 0 && activeCN.props.is_modifiable.dbValues[ 0 ] === '1' ) {
            evaluationInfo.status = 'mbmWorkpackageNotAssociated';
        } else if( workpackageToOpen.props.mbm0AssociatedActiveCNs.dbValues.indexOf( activeCN.uid ) > -1 && activeCN.props.is_modifiable.dbValues[ 0 ] === '0' ) {
            evaluationInfo.status = 'mbmReadOnlyAndWorkpackageAssociated';
        } else if( activeCN.props.is_modifiable.dbValues[ 0 ] === '0' ) {
            evaluationInfo.status = 'mbmReadOnly';
        }
    }

    if( appCtxSvc.ctx.preferences.EP_SplitChangeNotice &&
         appCtxSvc.ctx.preferences.EP_SplitChangeNotice[ 0 ] === 'MBOM' && evaluationInfo.status === 'mbmWorkpackageAssociated' &&
         activeCN.props.CMImplements && activeCN.props.CMImplements.dbValues.length === 0 ) {
        evaluationInfo.error = 'error';
    }
    return {
        evaluationInfo:evaluationInfo,
        trackingCN : activeCN
    };
}
/**
 *
 * @returns {String} String
 */
function getManufacturingChangeNoticeType() {
    let mcnTypeRevision = mbmConstants.MBM_MCN_TYPE;
    if( appCtxSvc.ctx.preferences.EPC_ManufacuringChangeNoticeType ) {
        let mcnType = appCtxSvc.ctx.preferences.EPC_ManufacuringChangeNoticeType[ 0 ];
        mcnTypeRevision = mcnType + 'Revision';
    }
    return mcnTypeRevision;
}

export default {
    loadImpactedWorkPackage,
    initialLoadData,
    mbmUpdateChangeNoticeStatus,
    updateSelection,
    mbmUpdateAdditionalPropertiesInVmo,
    mbmEvaluateToNavigateWorkpackage,
    filterMCN,
    getManufacturingChangeNoticeType,
    getImpactedCN
};
