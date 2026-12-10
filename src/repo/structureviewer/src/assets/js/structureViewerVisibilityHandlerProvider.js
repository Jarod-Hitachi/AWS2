// Copyright (c) 2022 Siemens

/**
 * This service is create viewer context data
 *
 * @module js/structureViewerVisibilityHandlerProvider
 */
import aceObjectToCSIDGeneratorService from 'js/aceObjectToCSIDGeneratorService';
import StructureViewerService from 'js/structureViewerService';
import { TracelinkSelectionHandler } from 'js/tracelinkSelectionHandler';
import AwPromiseService from 'js/awPromiseService';
import _ from 'lodash';
import assert from 'assert';
import aceObjectsToPackedOccurrenceCSIDsService from 'js/aceObjectsToPackedOccurrenceCSIDsService';
import VisOccmgmtCommunicationService from 'js/visOccmgmtCommunicationService';
import appCtxService from 'js/appCtxService';

var exports = {};
const VIEWER_TYPE_PREF = 'struct';
const CSID_CHAIN = 'CSID_CHAIN';

/**
 * Provides an instance of structure viewer selection handler
 *
 * @param {Object} viewerContextData Viewer Context data
 *
 * @return {StructureViewerVisibilityHandler} Returns viewer selection manager
 */
export let getStructureViewerVisibilityHandler = function( viewerContextData ) {
    var visibilityHandler = null;

    if( TracelinkSelectionHandler.instance.isRootSelectionTracelinkType() ) {
        visibilityHandler = TracelinkSelectionHandler.instance.createVisibilityHandler( StructureViewerVisibilityHandler,
            viewerContextData );
    } else {
        visibilityHandler = new StructureViewerVisibilityHandler( viewerContextData );
    }

    return visibilityHandler;
};

/**
 * Class to hold the structure viewer visibility data
 *
 * @constructor StructureViewerVisibilityHandler
 * @param {Object} viewerContextData Viewer Context data
 */
var StructureViewerVisibilityHandler = function( viewerContextData ) {
    assert( viewerContextData, 'Viewer context data can not be null' );
    var self = this;
    var _viewerCtxData = viewerContextData;
    var _isViewerVisibilityListenerAttached = false;
    let updateVisibilityFromViewerInProgress = false;
    /**
     * Register the viewer listener
     *
     * @return {Void}
     */
    self.registerForVisibilityEvents = function( _occmgmtContextNameKey ) {
        if( !_isViewerVisibilityListenerAttached ) {
            VisOccmgmtCommunicationService.instance.registerVisibilityEventsToAce( _occmgmtContextNameKey, VIEWER_TYPE_PREF + _occmgmtContextNameKey );
            _viewerCtxData.getVisibilityManager().addViewerVisibilityChangedListener( self.viewerVisibilityChangedListener );
            _isViewerVisibilityListenerAttached = true;
        }
    };

    /**
     * Get visibility of occurrence in viewer
     *
     * @param {Object} object view model object or CSID Chain object
     * @param {string} objectType if object is a View Model Object then object type, if CSID Chain object then 'CSID_CHAIN'
     * @returns {Boolean} boolean indicating of part is visible or not
     */
    self.internalGetOccVisibility = function( object, objectType ) {
        if( object && object.modelType && _.includes( object.modelType.typeHierarchyArray, 'Fgf0PartitionElement' ) ) {
            var visibility = _viewerCtxData.getVisibilityManager().getPartitionVisibility( StructureViewerService.instance.computePartitionChain( object ) );
            return !( visibility === _viewerCtxData.getVisibilityManager().VISIBILITY.PARTIAL ||
                visibility === _viewerCtxData.getVisibilityManager().VISIBILITY.INVISIBLE );
        }
        return self.getOccVisibility( _viewerCtxData, object, objectType );
    };

    /**
     * Clean viewer visibility listeners
     *
     * @param {object} eventData event data
     */
    self.internalToggleOccVisibility = function( eventData ) {
        if( eventData.object && eventData.object.modelType && _.includes( eventData.object.modelType.typeHierarchyArray, 'Fgf0PartitionElement' ) ) {
            _viewerCtxData.getVisibilityManager().togglePartitionPartVisibility( StructureViewerService.instance.computePartitionChain( eventData.object ) );
            let occmgmtActiveCtxKey = _viewerCtxData.getOccmgmtContextKey();
            VisOccmgmtCommunicationService.instance.notifyVisibilityChangesToAce( occmgmtActiveCtxKey, VIEWER_TYPE_PREF + occmgmtActiveCtxKey );
        } else {
            self.toggleOccVisibility( _viewerCtxData, eventData.object, eventData.objectType );
        }
    };

    /**
     * Viewer visibility changed listener
     * @param {Boolean} visibilityData visibility to set
     */
    self.viewerVisibilityChangedListener = function( visibilityData ) {
        updateVisibilityFromViewerInProgress = true;
        StructureViewerService.instance.updateViewerSelectionCommandsVisibility( _viewerCtxData );
        if( !appCtxService.getCtx( 'splitView.mode' ) ) {
            VisOccmgmtCommunicationService.instance.notifyVisibilityChangesToObservers( visibilityData );
        }
        let occmgmtActiveCtxKey = _viewerCtxData.getOccmgmtContextKey();
        VisOccmgmtCommunicationService.instance.notifyVisibilityChangesToAce(  occmgmtActiveCtxKey, VIEWER_TYPE_PREF + occmgmtActiveCtxKey );
    };

    /**
     * handle visibility changes from other Apps
     * @param {Object} visibilityData visibility data from other apps
     */
    self.internalHandleVisibilityChanges = function( visibilityData ) {
        if( updateVisibilityFromViewerInProgress || !visibilityData ) {
            updateVisibilityFromViewerInProgress = false;
            return;
        }
        let visibilityDataCache = {
            invisibleCsids: visibilityData.invisibleCsids,
            invisibleExceptionCsids: visibilityData.invisibleExceptionCsids,
            invisiblePartitionIds: visibilityData.invisiblePartitionIds
        };
        if( visibilityData.isStateChange ) {
            _viewerCtxData.getVisibilityManager().setVisibleState( visibilityData.occurrencesFromViewer, [], false, visibilityDataCache );
        } else {
            _viewerCtxData.getVisibilityManager().setPartsVisibility( visibilityData.occurrencesFromViewer, [], visibilityData.visibilityToSet, false, visibilityDataCache );
        }
    };

    /**
     * Gets visibility data from viewer
     * @returns {Object} visibilityData data
     */
    self.getVisibilityState = function() {
        return Object.create( {
            invisibleCsids: Object.values( _viewerCtxData.getVisibilityManager().invisibleCsids ),
            invisibleExceptionCsids: Object.values( _viewerCtxData.getVisibilityManager().invisibleExceptionCsids ),
            invisiblePartitionIds: Object.values( _viewerCtxData.getVisibilityManager().invisiblePartitionIds )
        } );
    };

    /**
     * Clean viewer visibility listeners
     * @param {Object} occmgmtContextNameKey occmgmt context name key
     * @param {Object} subPanelContext Sub panel context
     */
    self.cleanUp = function( occmgmtContextNameKey, subPanelContext ) {
        if( _isViewerVisibilityListenerAttached ) {
            _isViewerVisibilityListenerAttached = false;
            VisOccmgmtCommunicationService.instance.deregisterVisibilityEventsToAce( occmgmtContextNameKey, subPanelContext );
        }

        if( _viewerCtxData && _viewerCtxData.getVisibilityManager() ) {
            _viewerCtxData.getVisibilityManager().removeViewerVisibilityChangedListener(
                self.viewerVisibilityChangedListener );
        }
    };
};

/**
 * Toggle visibility of given vmo or CSID Chain
 * @param {Object} viewerCtxData Viewer context data
 * @param {Object} object view model object or CSID Chain object
 * @param {string} objectType if object is a View Model Object then object type, if CSID Chain object then 'CSID_CHAIN'
 */
StructureViewerVisibilityHandler.prototype.toggleOccVisibility = function( viewerCtxData, object, objectType  ) { // VMO/ { [CSID] : true} , string - objectTYpe/CSIDCHain
    if( objectType !== CSID_CHAIN ) {
        let csid = aceObjectToCSIDGeneratorService.getCloneStableIdChain( object );
        if( csid === '/' ) {
            csid = '';
        }
        var selectedObjects = [ object ];
        //Getting packed occurences from selected object if any and applying master visibility to all found packed occurences.
        getCloneStableIDsWithPackedOccurrences( viewerCtxData, selectedObjects ).then( function( response ) {
            if( response && response.csids && response.csids.length > 0 ) {
                var masterVisibility = !StructureViewerVisibilityHandler.prototype.getOccVisibility( viewerCtxData, object );
                response.csids.forEach( function( item ) {
                    viewerCtxData.getVisibilityManager().setPackedPartsVisibility( item, masterVisibility );
                } );
            } else {
                viewerCtxData.getVisibilityManager().toggleProductViewerVisibility( csid );
            }
            StructureViewerService.instance.updateViewerSelectionCommandsVisibility( viewerCtxData );
            let occmgmtActiveCtxKey = viewerCtxData.getOccmgmtContextKey();
            VisOccmgmtCommunicationService.instance.notifyVisibilityChangesToAce( occmgmtActiveCtxKey, VIEWER_TYPE_PREF + occmgmtActiveCtxKey );
        } );
    }else if( object.csids && object.csids.length > 0 ) {
        let csids = object.csids;
        viewerCtxData.getVisibilityManager().setPartsVisibility( csids, [], object.isVisible, true );
        StructureViewerService.instance.updateViewerSelectionCommandsVisibility( viewerCtxData );
        let occmgmtActiveCtxKey = viewerCtxData.getOccmgmtContextKey();
        VisOccmgmtCommunicationService.instance.notifyVisibilityChangesToAce( occmgmtActiveCtxKey, VIEWER_TYPE_PREF + occmgmtActiveCtxKey );
    }
};

StructureViewerVisibilityHandler.prototype.getOccVisibility = function( viewerCtxData, object, objectType ) {
    let csid = objectType === CSID_CHAIN ? object : aceObjectToCSIDGeneratorService.getCloneStableIdChain( object );
    if( csid === '/' ) {
        csid = '';
    }
    var visibility = viewerCtxData.getVisibilityManager().getProductViewerVisibility( csid );
    if( visibility === viewerCtxData.getVisibilityManager().VISIBILITY.PARTIAL ||
        visibility === viewerCtxData.getVisibilityManager().VISIBILITY.INVISIBLE ) {
        return false;
    }
    return true;
};


var getCloneStableIDsWithPackedOccurrences = function( viewerCtxData, selectedObjects ) {
    let occmgmtContext = StructureViewerService.instance.getOccmgmtContextFromViewerContext(
        viewerCtxData.getViewerCtxNamespace() );
    let currentProductCtx = occmgmtContext.productContextInfo;
    let packedOccPromise = aceObjectsToPackedOccurrenceCSIDsService.getCloneStableIDsWithPackedOccurrences( currentProductCtx, selectedObjects );
    if( !_.isUndefined( packedOccPromise ) ) {
        return packedOccPromise;
    }
    return AwPromiseService.instance.resolve();
};

export default exports = {
    getStructureViewerVisibilityHandler
};
