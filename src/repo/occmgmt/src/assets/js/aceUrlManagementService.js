// Copyright (c) 2024 Siemens

/**
 * @module js/aceUrlManagementService
 */

import appCtxSvc from 'js/appCtxService';
import AwStateService from 'js/awStateService';
import _ from 'lodash';
import aceContextStateMgmtService from 'js/aceContextStateMgmtService';
import occmgmtUtils from 'js/occmgmtUtils';

var exports = {};

export let urlParamsMap = {
    rootQueryParamKey: 'uid',
    selectionQueryParamKey: 'c_uid',
    openStructureQueryParamKey: 'o_uid',
    productContextQueryParamKey: 'pci_uid',
    csidQueryParamKey: 'c_csid',
    secondaryPageIdQueryParamKey: 'spageId',
    topElementQueryParamKey: 't_uid',
    pageIdQueryParamKey: 'pageId',
    recipeParamKey: 'recipe',
    subsetFilterParamKey: 'filter',
    contextOverride: 'incontext_uid',
    alternatePwaKey : 'altPwa',
    alternatePwa2Key : 'altPwa_2'
};

var shortURLParams = [ 'rootQueryParamKey', 'productContextQueryParamKey', 'selectionQueryParamKey', 'openStructureQueryParamKey', 'topElementQueryParamKey', 'secondaryPageIdQueryParamKey',
    'contextOverride', 'csidQueryParamKey', 'alternatePwaKey', 'alternatePwa2Key'
];

export let updateState = function( subPanelcontext, sublocInitialization ) {
    var newState = {
        pageId: 'tc_xrt_Content'
    };
    var isStateChanged = false;
    var previousState = subPanelcontext.occContext.previousState;

    if( appCtxSvc.ctx.splitView ) {
        var urlParamMapForCurrentContext = subPanelcontext.provider.urlParams;
        _.forEach( AwStateService.instance.params, function( value, parameter ) {
            if( _.values( urlParamMapForCurrentContext ).indexOf( parameter ) > -1 ) {
                var queryParam = _.invert( urlParamMapForCurrentContext )[ parameter ];
                var currentStateParam = urlParamsMap[ queryParam ];

                if( shortURLParams.includes( queryParam ) && value ) {
                    newState[ currentStateParam ] = value;
                } else if( subPanelcontext.occContext.currentState[ currentStateParam ] ) {
                    newState[ currentStateParam ] = subPanelcontext.occContext.currentState[ currentStateParam ];
                }

                isStateChanged = isStateChanged ? true : ( AwStateService.instance.params[ parameter ] || previousState[ currentStateParam ] ) &&
                    AwStateService.instance.params[ parameter ] !== previousState[ currentStateParam ];
            }
        } );
    } else {
        _.forEach( AwStateService.instance.params, function( value, name ) {
            if( AwStateService.instance.params[ name ] ) {
                newState[ name ] = value;
            }
        } );
        isStateChanged = _.keys( AwStateService.instance.params ).filter( function( key ) {
            return ( AwStateService.instance.params[ key ] || previousState[ key ] ) &&
                AwStateService.instance.params[ key ] !== previousState[ key ];
        } ).length !== 0;
    }

    var value = {};
    // On exiting the split view from inactive view, the expanded nodes have to be updated
    if( appCtxSvc.ctx.expandedNodes && subPanelcontext.occContext.transientRequestPref && _.isEmpty( subPanelcontext.occContext.transientRequestPref.expandedNodes ) ) {
        value.transientRequestPref = {
            expandedNodes: appCtxSvc.ctx.expandedNodes.map( ( { stableId } ) => stableId )
        };
    }


    if( isStateChanged && ( _.isEqual( newState.pageId, 'tc_xrt_Content' ) || _.isEqual( newState.pageId, subPanelcontext.provider.pageIdForContent ) ) ) {
        if( !_.isEmpty( subPanelcontext.occContext.currentState.uid ) && newState.uid !== subPanelcontext.occContext.currentState.uid ) {
            let currentState = { ...subPanelcontext.occContext.currentState };
            let mergedState = _.assign( {}, currentState, newState );
            value.currentState = mergedState;
        } else if( !_.isEqual( newState, subPanelcontext.occContext.currentState ) ) {
            // 1. In case of selection change in PWA, AwDataNavigator performs URL update.
            // 2. After URL update, AwDataNavigator syncs occContext's currentState with newState URL params
            // 3. Next, baseLocationService detects and fires locationChangeSuccess event as URL params got changed.
            // 4. That in turn triggers occmgmtSublocation component update, i.e., current API call.
            // 5. So by the time control comes here in case of selection change, occContext has already been synced with newState.
            // 6. Above if check is added to update context state only if newState and occContext currentState does NOT match.
            // This reduces unnecessary rendering of AwDataNavigator
            let state = aceContextStateMgmtService.createContextState( subPanelcontext.occContext, newState, true );
            value.currentState = state.currentState;
            value.previousState = state.previousState;

            if ( !sublocInitialization ) {
                occmgmtUtils.updateValueOnCtxOrState( '', value, subPanelcontext.occContext.viewKey );
            }
        }
    }

    if( !_.isEmpty( value ) ) {
        occmgmtUtils.updateValueOnCtxOrState( '', value, subPanelcontext.occContext );
    }

    return value;
};
var isURLUpdateToAddNewURLParameterInContentTabUrl = function() {
    var isUrlParamUpdate = false;
    _.forEach( AwStateService.instance.params, function( value, name ) {
        if( !_.isEqual( name, 'uid' ) && !_.isEqual( name, 'page' ) && !_.isEqual( name, 'pageId' ) && !_.isUndefined( value ) && !_.isNull( value ) && !isUrlParamUpdate ) {
            isUrlParamUpdate = true;
        }
    } );
    return isUrlParamUpdate;
};

export let updateUrlFromCurrentState = function( provider, currentState, replaceLocation  ) {
    var paramsToNavigate = { ...AwStateService.instance.params };
    if( appCtxSvc.ctx.splitView ) {
        _.forEach( currentState, function( value, parameter ) {
            if( _.values( urlParamsMap ).indexOf( parameter ) > -1 ) {
                var queryParam = _.invert( urlParamsMap )[ parameter ];
                if( shortURLParams.includes( queryParam ) ) {
                    paramsToNavigate[ provider.urlParams[ queryParam ] ] = value;
                } else if( paramsToNavigate[ provider.urlParams[ queryParam ] ] ) {
                    paramsToNavigate[ provider.urlParams[ queryParam ] ] = null;
                }
            }
        } );
    } else {
        _.forEach( currentState, function( value, name ) {
            paramsToNavigate[ name ] = value;
        } );
    }

    paramsToNavigate.edit = undefined;
    if( isURLUpdateToAddNewURLParameterInContentTabUrl() && replaceLocation !== false ) {
        AwStateService.instance.go( AwStateService.instance.current.name, paramsToNavigate, { location: 'replace' } );
    } else {
        AwStateService.instance.go( AwStateService.instance.current.name, paramsToNavigate );
    }
};
export default exports = {
    updateState,
    updateUrlFromCurrentState
};
