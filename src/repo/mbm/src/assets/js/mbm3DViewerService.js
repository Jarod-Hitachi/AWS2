// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * @module js/mbm3DViewerService
 */

import { constants as mbmConstants } from 'js/mbmConstants';
import { ExistWhen } from 'js/hocCollection';
const DivExistWhen = ExistWhen( 'div' );
import Awv0StructureViewerPage from 'viewmodel/Awv0StructureViewerPageViewModel';
import mbmUtils from 'js/mbmUtils';
import viewerContextSvc from 'js/viewerContext.service';

const viewerCtxNamespaces = {
    ebomContext: 'awDefaultViewer',
    mbomContext: 'awStructureCompareViewer'
};

/**
 * @param {Object} props props
 * @returns {Object} render element
 */
export function render3DViewer( props ) {
    return (
        <DivExistWhen className='sw-column w-12 h-12' existWhen={props.viewModel.data.viewerContext}>
            <Awv0StructureViewerPage className='w-12 h-12' subPanelContext={props.viewModel.data.viewerContext} viewerStateProp={props.fields.viewerStateProp}></Awv0StructureViewerPage>
        </DivExistWhen>
    );
}

/**
 *
 * @param {Object} mbmContext  mbmCntext
 * @param {Object} occContext occContext
 * @param {String} contextKey contextKey
 * @param {String} viewerSecurityMarkerHandlerFnKey viewerSecurityMarkerHandlerFnKey
 * @returns {Object} viewer context
 */
function update3DViewerContext( mbmContext, occContext, contextKey, viewerSecurityMarkerHandlerFnKey, showGraphics ) {
    if ( occContext && Object.keys( occContext.productContextInfo ).length > 0 && Object.keys( occContext.topElement ).length > 0 ) {
        let context = {
            mbmCntext: mbmContext,
            occContext: occContext,
            contextKey: contextKey,
            viewerSecurityMarkerHandlerFnKey: viewerSecurityMarkerHandlerFnKey,
            showGraphics: showGraphics
        };
        return { selection: occContext.pwaSelection, context: context };
    }
    return null;
}
/**
 * hides viewer root node
 * @param {String} contextKey view key
 */
function hideViewerRootNode( contextKey, isClear3D, mbmContext ) {
    if ( isClear3D ) {
        let isClear3DViewer = mbmUtils.getContextValue( mbmContext, 'isClear3DViewer' );
        isClear3DViewer[contextKey] = false;
        const objToUpdate = mbmUtils.getValueToUpdate( isClear3DViewer, 'isClear3DViewer' );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
    }
    let viewerContextData = viewerContextSvc.getRegisteredViewerContext( viewerCtxNamespaces[contextKey] );
    if ( viewerContextData ) {
        viewerContextSvc.executeAllOffCommand( viewerContextData );
    }
}

/**
 * Clears viewer when 3d is not active
 * @param {Boolean} isViewerLoading status of 3d getting loaded
 * @param {Object} viewerState viwer atomic data
 * @param {Object} mbmContext view key
 */
function cleanup3DViewer( isViewerLoading, viewerState, mbmContext ) {
    let isFocusOrUnfocusModeWith3DActivated = mbmUtils.getContextValue( mbmContext, mbmConstants.FOCUS_UNFOCUS_MODE_WITH_3D_ACTIVATED );
    let viewerContextData = viewerContextSvc.getRegisteredViewerContext( viewerCtxNamespaces[viewerState.occmgmtContextKey] );
    if( viewerContextData &&  !isViewerLoading ) {
        viewerContextData.updateViewerAtomicData( 'AllInvisibleExceptionCSIDs', viewerContextData.getVisibilityManager().invisibleExceptionCsids );
        viewerContextData.updateViewerAtomicData( 'AllInvisibleCSIDs', viewerContextData.getVisibilityManager().invisibleCsids );
    }
    if ( !isViewerLoading && viewerState && viewerState.occmgmtContextKey && isFocusOrUnfocusModeWith3DActivated[viewerState.occmgmtContextKey] ) {
        hideViewerRootNode( viewerState.occmgmtContextKey );

        isFocusOrUnfocusModeWith3DActivated[viewerState.occmgmtContextKey] = false;
        const objToUpdate = mbmUtils.getValueToUpdate( isFocusOrUnfocusModeWith3DActivated, mbmConstants.FOCUS_UNFOCUS_MODE_WITH_3D_ACTIVATED );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
    }
}


export default {
    render3DViewer,
    update3DViewerContext,
    hideViewerRootNode,
    cleanup3DViewer
};
