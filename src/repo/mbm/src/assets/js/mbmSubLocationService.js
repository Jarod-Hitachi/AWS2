// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

import _ from 'lodash';
import appCtxService from 'js/appCtxService';
import { constants as mbmConstants } from 'js/mbmConstants';
import AwStateService from 'js/awStateService';
import cdmSvc from 'soa/kernel/clientDataModel';
import localeService from 'js/localeService';
import mbmAlignmentInitializationService from 'js/mbmAlignmentInitializationService';
import dataManagementService from 'soa/dataManagementService';
import mbmUtils from 'js/mbmUtils';
/**
 *
 */
function initializeStateData(pageContextLoaded) {
    if (!pageContextLoaded) {
        return;
    }

    let promises = [];

    let taskPageContext = {};
    promises.push( localeService.getLocalizedText( 'mbmMessages', 'subTaskName' ).then( function( subTaskName ) {
        taskPageContext.subTaskName = subTaskName;
    } ) );
    promises.push( localeService.getLocalizedText( 'mbmMessages', 'taskName' ).then( function( taskName ) {
        taskPageContext.taskName = taskName;
    } ) );

    let cc_uid = AwStateService.instance.params.cc_uid;
    let cn_uid = AwStateService.instance.params.impacting_cn;
    let mcn_uid = AwStateService.instance.params.tracking_cn;
    let epPageContext = appCtxService.getCtx( 'epPageContext' );
    let ebomPCI = epPageContext.ebomPCI.uid;
    let mbomPCI = epPageContext.mbomPCI.uid;
    let processPCI = epPageContext.processPCI ? epPageContext.processPCI.uid : null;
    let ebomTopElement = epPageContext.ebomRootElement;
    let mbomTopElement = epPageContext.mbomRootElement;

    let objectToLoad = [];

    let scopesInfo = mbmAlignmentInitializationService.getScopes( mbmConstants.MBM_SCOPE_INFO, cc_uid );
    if( scopesInfo && scopesInfo.length > 0 ) {
        _.forEach( scopesInfo, function( scopeUid ) {
            objectToLoad.push( scopeUid );
        } );
    }

    if( cc_uid ) {
        objectToLoad.push( cc_uid );
    }
    if( cn_uid ) {
        objectToLoad.push( cn_uid );
    }
    if( mcn_uid ) {
        objectToLoad.push( mcn_uid );
    }
    if( objectToLoad.length > 0 ) {
        promises.push( dataManagementService.loadObjects( objectToLoad ).then( function() {
            let response;
            let ccObject = cdmSvc.getObject( cc_uid );
            let cnObject = cdmSvc.getObject( cn_uid );
            let mcnObject = cdmSvc.getObject( mcn_uid );

            if( cnObject ) {
                taskPageContext.cnObject = cnObject;
            }

            if( mcnObject ) {
                taskPageContext.cnObject = mcnObject;
            }

            if( ccObject ) {
                if( taskPageContext.cnObject ) {
                    taskPageContext.cnName = taskPageContext.cnObject.props.object_string.uiValues[ 0 ];
                }
                taskPageContext.ccName = ccObject.props.object_string.dbValues[ 0 ];
                appCtxService.updateCtx( mbmConstants.MBM_TASKPAGE_CONTEXT, taskPageContext );

                response = {
                    modelObjectsToOpen: {
                        ebomContextInfo: {
                            modelObject: ccObject,
                            pciUid: ebomPCI,
                            topElement: ebomTopElement
                        },
                        mbomContextInfo: {
                            modelObject: ccObject,
                            pciUid: mbomPCI,
                            topElement: mbomTopElement
                        },
                        processPCI: processPCI
                    },
                    cnObject: cnObject
                };
            }
            return response;
        } ) );
    }

    return Promise.all( promises ).then( function( response ) {
        return response[ 2 ];
    } );
}

/**
 *
 * @param {Object} splitViewConfig splitViewConfig
 */
function initializeSplitView( splitViewConfig ) {
    appCtxService.registerCtx( mbmConstants.MBM_ACE_ACTIVE_CONTEXT, { key: '' } );
    appCtxService.registerCtx( mbmConstants.MBM_SPLIT_VIEW_KEY, splitViewConfig );
}
/**
 * @param {object} mbmContext mbmContext
 * @param {String} ccUid ccUid
 */
function destroyMultiBomManager( mbmContext, ccUid ) {
    if( mbmContext.getValue() && AwStateService.instance.current.name !== 'multiBOMManager' ) {
        let objToUpdate = mbmContext;
        objToUpdate[ mbmConstants.MBM_FOCUS_MODE ] = false;
        objToUpdate[ mbmConstants.MBM_ENABLE_FOCUS ] = false;

        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        mbmUtils.clearFromContext( mbmContext, [ mbmConstants.MBM_SELECTED_SCOPE ], 'mbomContext' );
        mbmUtils.clearFromContext( mbmContext, [ mbmConstants.MBM_SELECTED_SCOPE ], 'ebomContext' );
        mbmAlignmentInitializationService.removeScopes( mbmConstants.MBM_SCOPE_INFO, ccUid );
    }

    appCtxService.unRegisterCtx( mbmConstants.MBM_TASK_PAGE_CONTEXT );
    appCtxService.unRegisterCtx( mbmConstants.MBM_ACE_ACTIVE_CONTEXT );
    appCtxService.unRegisterCtx( mbmConstants.MBM_SPLIT_VIEW_KEY );
}
export default {
    initializeSplitView,
    initializeStateData,
    destroyMultiBomManager
};
