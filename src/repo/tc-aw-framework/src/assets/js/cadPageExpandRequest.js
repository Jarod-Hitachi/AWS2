// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Retrieve product structure information
 *
 * @module js/cadPageExpandRequest
 */

import propPolicySvc from 'soa/kernel/propertyPolicyService';
import soaSvc from 'soa/kernel/soaService';
import logger from 'js/logger';
import pvwPSConverterService from 'js/pvwPSConverterService';
import browserUtils from 'js/browserUtils';
import _ from 'lodash';
import preferenceService from 'soa/preferenceService';

export class CadPageExpandRequest {
    /**
     * CadPageExpandRequest constructor
     *
     * @param {Object} topBOMLine top bom line to be loaded
     */
    constructor( topBOMLine ) {
        this.topBOMLine = topBOMLine;
        this.uidToCsidChainMap = new Map();
        this.psLoaderListeners = [];
        this.isWebWorkerEnabled = false;
        this.pageSize = 2000;
    }

    /**
     * Add product structure load listener.
     *
     * @param {Object} psLoaderListener PS loader structure load listener
     */
    addProductStructureListener( psLoaderListener ) {
        if( !_.includes( this.psLoaderListeners, psLoaderListener ) ) {
            this.psLoaderListeners.push( psLoaderListener );
        }
    }

    /**
     * Remove product structure load listener.
     *
     * @param {Object} psLoaderListener PS loader structure load listener to be removed
     */
    removeProductStructureListener( psLoaderListener ) {
        const index = this.psLoaderListeners.indexOf( psLoaderListener );
        if( index > -1 ) {
            this.psLoaderListeners.splice( index, 1 );
        }
    }

    notifyProductStructureResultLoadedOnWorker( workerPort ) {
        _.forEach( this.psLoaderListeners, listener => {
            if( listener && typeof listener.onProductStructureResultLoadedOnWorker === 'function' ) {
                listener.onProductStructureResultLoadedOnWorker.call( listener, workerPort );
            } else {
                throw new Error( 'Expected onProductStructureResultLoadedOnWorker function not found on product structure builder' );
            }
        } );
    }

    notifyProductStructureResultLoaded( productStructureResult ) {
        _.forEach( this.psLoaderListeners, listener => {
            if( listener && typeof listener.onProductStructureResultLoaded === 'function' ) {
                listener.onProductStructureResultLoaded.call( listener, productStructureResult );
            } else {
                throw new Error( 'Expected onProductStructureResultLoaded function not found on product structure builder' );
            }
        } );
    }

    startPSConverterWorker( inputPS, isFinalResponse, numLinesLoaded, numLinesRemaining ) {
        let psResultWorker = null;
        if( window.SharedWorker && this.isWebWorkerEnabled ) {
            //Instance of the shared worker
            psResultWorker = pvwPSConverterService.getPVWProductStructureWorker();
        }
        if( psResultWorker ) {
            //const workerStartTime = window.performance.now();
            psResultWorker.port.postMessage( [ 'INIT', inputPS, this.uidToCsidChainMap, browserUtils.getBaseURL(), this.topBOMLine.uid, isFinalResponse, numLinesLoaded, numLinesRemaining ] );
            this.notifyProductStructureResultLoadedOnWorker( psResultWorker.port );
        } else {
            logger.info( 'Your browser doesn\'t support web workers. Calling converter on main thread.' );
            let cadPageExpandResultInstance = pvwPSConverterService.processProductStructure(
                inputPS, this.uidToCsidChainMap, browserUtils.getBaseURL(), this.topBOMLine.uid, isFinalResponse, numLinesLoaded, numLinesRemaining );
            this.notifyProductStructureResultLoaded( cadPageExpandResultInstance );
        }
    }

    /**
     * Define the property policy for loading vis data
     *
     * @returns {Object} property policy object
     */
    static getVisPropertyPolicy() {
        return {
            useRefCount: false,
            types: [ {
                name: 'BOMLine',
                properties: [ {
                    name: 'bl_bomview_uid'
                },
                {
                    name: 'bl_occurrence_uid'
                },
                {
                    name: 'bl_clone_stable_occurrence_id'
                },
                {
                    name: 'bl_absocc_uid_in_topline_context'
                },
                {
                    name: 'bl_abs_occ_id'
                },
                {
                    name: 'bl_line_name'
                },
                {
                    name: 'bl_has_children'
                },
                {
                    name: 'bl_parent'
                },
                {
                    name: 'bl_jt_override_children'
                },
                {
                    name: 'bl_is_occ_suppressed'
                },
                {
                    name: 'bl_revision'
                },
                {
                    name: 'fnd0RelativeTransform'
                },
                {
                    name: 'fnd0RelativeTransformOverride'
                },
                {
                    name: 'bl_bounding_boxes',
                    modifier: [ {
                        name: 'withProperties',
                        Value: 'true'
                    } ]
                }
                ]
            },
            {
                name: 'BOMWindow',
                properties: [ {
                    name: 'top_line',
                    modifier: [ {
                        name: 'withProperties',
                        Value: 'true'
                    } ]
                },
                {
                    name: 'revision_rule'
                }
                ]
            },
            {
                name: 'ImanFile',
                properties: [ {
                    name: 'original_file_name'
                } ]
            }
            ]
        };
    }

    /**
     * Expand product structure for visualization
     * *******We need to pass a context to be expanded. In ALL OFF case we may not want expand complete root.*******
     */
    getProductStructure() {
        try{
            let betaPrefValue = preferenceService.getLoadedPrefs().AWC_visExposedBetaFeatures;
            if( betaPrefValue && Array.isArray( betaPrefValue ) && _.includes( betaPrefValue, 'enableWebWorker' ) ) {
                this.isWebWorkerEnabled = true;
            }
            _.forEach( betaPrefValue, value => {
                if( _.startsWith( value, 'psLoaderPageSize' ) ) {
                    let splitArr = _.split( value, '_' );
                    if( Array.isArray( splitArr ) && splitArr.length > 1 ) {
                        this.pageSize = parseInt( splitArr[1] );
                    }
                    return false;
                }
            } );
        }catch( error ) {
            logger.error( 'Failed to read beta pref value  : ' + error );
        }
        const policyId = propPolicySvc.register( CadPageExpandRequest.getVisPropertyPolicy() );
        const soaInput = {
            bomLines: [ this.topBOMLine ],
            expandSettings: {
                maxLevel: [ '0' ],
                childrenThenDepthFirst: [ 'true' ]
            },
            pageSize: this.pageSize,
            expandOptions: {
                dataSetInfoToLoad: [ {
                    relationName: 'IMAN_Rendering',
                    namedRefHandler: 3,
                    relatedObjAndNamedRefs: [ {
                        objectTypeName: 'DirectModel',
                        namedReferenceNames: [ 'JTPART' ]
                    } ]
                } ],
                additionalInfo: {
                    strMap: {
                        includeHiddenLinesByPacking: [ 'true' ],
                        includeExplodedLines: [ 'true' ]
                    }
                }
            }
        };
        // Call SOA to start expansion of structure
        const startExpandSOAStartTime = window.performance.now();
        soaSvc.post( 'StructureManagement-2021-12-StructureSearch', 'startExpandBOMLines2', soaInput ).then( response => {
            const startExpandSOAEndTime = window.performance.now();
            //UnRegister Policy
            if( policyId ) {
                propPolicySvc.unregister( policyId );
            }
            logger.info( 'Got first response in  : ' + ( startExpandSOAEndTime - startExpandSOAStartTime ) / 1000 + ' s' );
            this.processPSResponse( response );
        } );
    }

    /**
     * Expand product structure further for visualization
     *
     * @param {Object} currCursor current cursor object for fetching next set of results
     * @returns {Promise} A promise that is resolved after expand structure is completed
     */
    nextProductStructure( currCursor ) {
        const policyId = propPolicySvc.register( CadPageExpandRequest.getVisPropertyPolicy() );
        const soaInput = {
            expandCursor: currCursor,
            pageSize: this.pageSize,
            expandOptions: {
                dataSetInfoToLoad: [ {
                    relationName: 'IMAN_Rendering',
                    namedRefHandler: 3,
                    relatedObjAndNamedRefs: [ {
                        objectTypeName: 'DirectModel',
                        namedReferenceNames: [ 'JTPART' ]
                    } ]
                } ],
                additionalInfo: {
                    strMap: {
                        includeHiddenLinesByPacking: [ 'true' ],
                        includeExplodedLines: [ 'true' ]
                    }
                }
            }
        };

        // Call SOA to get next set of expansion of structure
        const nextExpandSOAStartTime = window.performance.now();
        return soaSvc.post( 'StructureManagement-2021-12-StructureSearch', 'nextExpandBOMLines2', soaInput ).then( response => {
            const nextExpandSOAEndTime = window.performance.now();
            //UnRegister Policy
            if( policyId ) {
                propPolicySvc.unregister( policyId );
            }
            logger.info( 'Got next response in  : ' + ( nextExpandSOAEndTime - nextExpandSOAStartTime ) / 1000 + ' s' );
            this.processPSResponse( response );
        } );
    }

    /**
     * Process last response
     */
    processPSResponse( response ) {
        logger.info( 'Processing next response' );
        _.forEach( response.foundObjects, ( foundModelObject ) => {
            try {
                let currModelObject = foundModelObject;
                let csid_path = '';
                if( currModelObject.props && currModelObject.props.bl_parent && !currModelObject.props.bl_parent.dbValues[ 0 ] ) {
                    csid_path = '/';
                } else {
                    while( currModelObject ) {
                        let currModelObjectCsidChain = this.uidToCsidChainMap.get( currModelObject.uid );
                        if( currModelObjectCsidChain ) {
                            csid_path = currModelObjectCsidChain + '/' + csid_path;
                            break;
                        }
                        let props = currModelObject.props;
                        if( props.bl_parent && props.bl_clone_stable_occurrence_id ) {
                            if( props.bl_clone_stable_occurrence_id.dbValues[ 0 ] ) {
                                csid_path = props.bl_clone_stable_occurrence_id.dbValues[ 0 ] + '/' + csid_path;
                            }
                            if( props.bl_parent.dbValues[ 0 ] ) {
                                currModelObject = response.ServiceData.modelObjects[ props.bl_parent.dbValues[ 0 ] ];
                            } else {
                                currModelObject = null;
                            }

                            if( !currModelObject ) {
                                break;
                            }
                        } else {
                            if( this.topBOMLine.uid !== currModelObject.uid ) {
                                logger.error( 'CSID Generation failed:  The mandatory property bl_parent or bl_clone_stable_occurrence_id is missing. : ' + currModelObject.props );
                            }
                            break;
                        }
                    }
                }
                // Remove the trailing / from the csid chain
                if( csid_path.length > 1 ) {
                    csid_path = csid_path.slice( 0, csid_path.length - 1 );
                }
                this.uidToCsidChainMap.set( foundModelObject.uid, csid_path );
            } catch {
                error => {
                    logger.error( 'Could not compute csid for UID : ' + foundModelObject.uid );
                    logger.error( 'Error : ' + error );
                };
            }
        } );
        const isFinalResponse = response && response.expandCursor && response.expandCursor.type === 'unknownType';
        const numLinesLoaded =  response && response.objectsDone  ? response.objectsDone : 0;
        const numLinesRemaining =  response && response.estimatedObjectsLeft  ? response.estimatedObjectsLeft : 0;
        this.startPSConverterWorker( response, isFinalResponse, numLinesLoaded, numLinesRemaining );
        if( !isFinalResponse ) {
            this.nextProductStructure( response.expandCursor );
        } else {
            logger.info( 'PS loading completed' );
        }
    }
}
