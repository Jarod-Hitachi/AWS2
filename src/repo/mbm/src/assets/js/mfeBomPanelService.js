// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/mfeBomPanelService
 */
import _ from 'lodash';
import appCtxService from 'js/appCtxService';
import { constants as mbmConstants } from 'js/mbmConstants';
import localStrg from 'js/localStorage';
import AwStateService from 'js/awStateService';
import eventBus from 'js/eventBus';
import ctxStateMgmtService from 'js/aceContextStateMgmtService';
import mbmStructureConfigurationService from 'js/mbmStructureConfigurationService';
import mbmOnDemandCompareService from './mbmOnDemandCompareService';
const urlParamsMap = {
    productContextQueryParamKey: 'pci_uid',
    rootQueryParamKey: 'uid'
};

/**
 * @param {Object} subPanelContext subPanelContext
 * @returns {Object} event subscribe object
 */
function initializeMfeBomPanel( subPanelContext ) {
    let provider = subPanelContext.provider;
    let contextKey = provider.contextKey;
    let useAutoBookmark = provider.useAutoBookmark;
    let requestPref = provider.requestPref;

    let currentContext = {};
    let modelObject = subPanelContext.baseSelection.modelObject;
    let productCtx = subPanelContext.baseSelection.pciUid;
    let topElement = subPanelContext.baseSelection.topElement;
    if ( productCtx ) {
        currentContext.pci_uid = productCtx;
    }
    if ( topElement ) {
        currentContext.o_uid = topElement.uid;
    }

    currentContext.uid = modelObject.uid;
    let contextState = {
        currentState: currentContext,
        pwaSelectionModel: {},
        requestPref: requestPref,
        urlParams: provider.urlParams,
        expansionCriteria: {},
        transientRequestPref: {},
        breadcrumbConfig: provider.breadcrumbConfig,
        modelObject: modelObject,
        startFreshNavigation: false,
        structureKey: provider.structureKey,
        configFilterPanelTitle:provider.configurationTitle
    };

    if ( provider.showTopNode ) {
        contextState.showTopNode = provider.showTopNode;
    }

    appCtxService.registerCtx( contextKey, contextState );
    appCtxService.registerCtx( mbmConstants.MBM_ACE_ACTIVE_CONTEXT, {
        key: contextKey
    } );
    updateContextState( contextKey, subPanelContext, currentContext.o_uid );
    mbmStructureConfigurationService.initialize( subPanelContext );

    return {
        eventSubs: eventBus.subscribe( 'appCtx.update', function( eventData ) {
            if ( eventData && eventData.name === contextKey && eventData.target === 'currentState' ) {
                updateUrlFromCurrentState( contextKey, eventData );
            }
        } )
    };
}

/**
 *
 * @param {String} contextKey contextKey
 * @param {Object} eventData eventData
 */
function updateUrlFromCurrentState( contextKey, eventData ) {
    let mbmNavigationContext = appCtxService.ctx.mbmNavigationContext;
    if ( !mbmNavigationContext ) {
        mbmNavigationContext = {
            navigationParams: AwStateService.instance.params
        };
        appCtxService.ctx.mbmNavigationContext = mbmNavigationContext;
    }
    var currentState = eventData.value[contextKey].currentState;

    _.forEach( currentState, function( value, name ) {
        if ( name === 'pci_uid' ) {
            if ( contextKey === mbmConstants.EBOM_CONTEXT ) {
                mbmNavigationContext.navigationParams.ebomPCI = value;
            }
            if ( contextKey === mbmConstants.MBOM_CONTEXT ) {
                mbmNavigationContext.navigationParams.mbomPCI = value;
            }
        }
    } );

    AwStateService.instance.go( AwStateService.instance.current.name, mbmNavigationContext.navigationParams );
    if ( mbmNavigationContext.navigationParams.ebomPCI && mbmNavigationContext.navigationParams.mbomPCI ) {
        delete appCtxService.ctx.mbmNavigationContext;
    }
}

/**
 *
 * @param {String} contextKey contextKey
 * @param {Object} subPanelContext subPanelContext
 * @param {String} o_uid o_uid
 */
function updateContextState( contextKey, subPanelContext, o_uid ) {
    let newState = {o_uid:o_uid};
    let isStateChanged = false;
    let previousState = subPanelContext.occContext.previousState;
    let urlParamMapForCurrentContext = subPanelContext.provider.urlParams;
    _.forEach( AwStateService.instance.params, function( value, parameter ) {
        if ( _.values( urlParamMapForCurrentContext ).indexOf( parameter ) > -1 ) {
            var queryParam = _.invert( urlParamMapForCurrentContext )[parameter];
            var currentStateParam = urlParamsMap[queryParam];

            if ( subPanelContext.occContext.currentState[currentStateParam] ) {
                newState[currentStateParam] = subPanelContext.occContext.currentState[currentStateParam];
            } else {
                //Refer: TCM-424728 - Opening WP with changes form Mfg Impact popup throws error for the first time
                if( queryParam === 'productContextQueryParamKey'  && value === undefined  ) {
                    newState[currentStateParam] = subPanelContext.baseSelection.pciUid;
                }else{
                    newState[currentStateParam] = value;
                }
            }

            isStateChanged = isStateChanged ? true : ( AwStateService.instance.params[parameter] || previousState[currentStateParam] ) &&
                AwStateService.instance.params[parameter] !== previousState[currentStateParam];
        }
    } );

    if ( isStateChanged ) {
        if ( !_.isEmpty( subPanelContext.occContext.currentState.uid ) && newState.uid !== subPanelContext.occContext.currentState.uid ) {
            //Sync Context State as reload of Page will be handled by top level component.
            ctxStateMgmtService.syncContextState( null, newState, subPanelContext.occContext );
        } else {
            ctxStateMgmtService.updateContextState( null, newState, false, subPanelContext.occContext );
        }
    }
}
/**
 *
 * @param {Object} subPanelContext subPanelContext
 */
function removeTreeState( subPanelContext ) {
    let provider = subPanelContext.provider;
    let treeContextKey = provider.viewBase + _.upperFirst( provider.viewModes.TreeView.primaryWorkArea );
    if ( treeContextKey ) {
        let allLocalStates = localStrg.get( 'awTreeTableState' );
        let allLocalStatesJson = JSON.parse( allLocalStates );
        delete allLocalStatesJson[treeContextKey];
        let stringToPersist = JSON.stringify( allLocalStatesJson );
        localStrg.publish( 'awTreeTableState', stringToPersist );
    }
    mbmOnDemandCompareService.setCompareToggleSelectionToLocalStorage( false );
}

/**
 *
 * @param {Object} subPanelContext subPanelContext
 * @param {Object} eventSubs eventSubs
 */
function destroyMfeBomPanel( subPanelContext, eventSubs ) {
    if ( eventSubs ) {
        eventBus.unsubscribe( eventSubs );
    }
    mbmStructureConfigurationService.destroy( subPanelContext );
}

export default {
    initializeMfeBomPanel,
    removeTreeState,
    destroyMfeBomPanel
};
