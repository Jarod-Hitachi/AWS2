// Copyright (c) 2023 Siemens

/**
 * Service defines functionality related to structure viewer.
 * @module js/cbaPropertyLoaderService
 */
import appCtxSvc from 'js/appCtxService';
import _ from 'lodash';
import eventBus from 'js/eventBus';
import propPolicySvc from 'soa/kernel/propertyPolicyService';
import soaService from 'soa/kernel/soaService';
import logger from 'js/logger';
import cbaQuantityManagedService from 'js/cbaQuantityManagedService';

/** Map to store view and its property policy */
let _viewToVizPropPolicyId = new Map();

/**
 * Initialize cbaPropertyLoaderService service
 */
export let initializeService = function( ) {
    eventBus.subscribe( 'awViewerContext.update', _loadProperties );
    eventBus.subscribe( 'locationChangeSuccess', _processingPost3DDeactivated );
};

/**
 * Load properties
 * 
 * @param {object} eventData event data
 */
let _loadProperties = function( eventData ) {
    if( eventData && eventData.property === 'occmgmtContextName' ) {
        _loadPropertiesForView( eventData.value, [ 'awb0ExplodedLineCSIDs' ] );
    }
};

/**
 * Process module specific handling post 3D deactivated
 * 
 * @param {object} eventData event data
 */
let _processingPost3DDeactivated = function( eventData ) {
    if( eventData ) {
        let contextKey = appCtxSvc.getCtx( 'aceActiveContext.key' );
        if( eventData.oldUrl.indexOf( 'spageId=Awv0StructureViewerPageContainer' ) >= 0 ||
        eventData.oldUrl.indexOf( 'spageId2=Awv0StructureViewerPageContainer' ) >= 0 ) {
            _unRegisterPropPolicy( contextKey );
        }
    }
};

/**
 * load given properties for all quatity managed objects in given view
 * 
 * @param { string } viewToReact viewKey for which properties to load
 * @param { Array } propertiesToLoad List of properties to laod
 */
let _loadPropertiesForView = function( viewToReact, propertiesToLoad ) {
    if( viewToReact && !_viewToVizPropPolicyId.has( viewToReact ) && !_.isEmpty( propertiesToLoad ) ) {
        // Get all loaded tree nodes in respective view and find summary lines and their children where we need their corresponding exploded lines CSIDs.
        let nodesToFetchExplodedLineCSIDs = [];
        let viewContextObject = appCtxSvc.getCtx( viewToReact );
        let vmc = viewContextObject.vmc;
        let loadedVMOs = vmc.getLoadedViewModelObjects();
        for ( let index = 0; index < loadedVMOs.length; index++ ) {
            const element = loadedVMOs[index];
            let isLoadExploded = cbaQuantityManagedService.isQuantityManagedLine( element );
            if( isLoadExploded ) {
                nodesToFetchExplodedLineCSIDs.push( { type : element.type, uid : element.uid } );
            }
        }
        if( nodesToFetchExplodedLineCSIDs.length > 0 ) {
            // PropertyLoad awb0ExplodedLineCSIDs on all summary lines and their children.
            const input = {
                objects: nodesToFetchExplodedLineCSIDs,
                attributes: propertiesToLoad
            };
            try {
                soaService.post( 'Core-2006-03-DataManagement', 'getProperties', input );
            } catch ( err ) {
                logger.info( `Failure while loading property awb0ExplodedLineCSIDs ${err}` );
            }
        }

        // Register 'awb0ExplodedLineCSIDs' property in policy only when 3D tab is ON to keep getting exploded lines CSIDs on summary line in Tree. 
        if( !_viewToVizPropPolicyId.has( viewToReact ) ) {
            let policyIOverrideGetOcc = {
                types: [ {
                    name: 'Awb0PartElement',
                    properties: [ {
                        name: 'awb0ExplodedLineCSIDs'
                    } ]
                } ]
            };
            let policyId = propPolicySvc.register( policyIOverrideGetOcc );
            _viewToVizPropPolicyId.set( viewToReact, policyId );
        }
    }
};

// Unregister EBOM Viz Client specific property policy post 3D tab closure.
/**
 * 
 * @param {string} viewToReact view key for which to un-register policy
 */
let _unRegisterPropPolicy = function( viewToReact ) {
    if( _viewToVizPropPolicyId.get( viewToReact ) ) {
        propPolicySvc.unregister( _viewToVizPropPolicyId.get( viewToReact ) );
        _viewToVizPropPolicyId.delete( viewToReact );
    }
};
const exports = {
    initializeService
};

export default exports;
