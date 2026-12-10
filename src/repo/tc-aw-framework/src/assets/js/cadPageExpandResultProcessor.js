// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Convert PS expand response to PVW format
 *
 * @module js/cadPageExpandResultProcessor
 */

/**
 * function to process product structure
 *
 * @param {Object} inputPS input product structure data
 * @param {Object} baseURL base URL
 * @param {Object} topLineUid top line uid
 * @param {Boolean} isFinalResponse boolean indicating if this is a final response
 * @param {Object} loadedMO loaded model objects
 *
 */
export const processProductStructureResult = () => {
    // eslint-disable-next-line no-undef
    onconnect = ( event ) => {
        const port = event.ports[ 0 ];
        let psLoaderPort = null;
        let nodesArray = null;
        let allChildrenMap = null;
        port.onmessage = ( e ) => {
            if( e.data.action === 'INIT' ) {
                psLoaderPort = e.ports[ 0 ];
                attachPSResultResponseListener();
                psLoaderPort.postMessage( [ 'GETNODEIDS' ] );
            }
        };

        const attachPSResultResponseListener = () => {
            psLoaderPort.onmessage = ( e ) => {
                switch ( e.data[ 0 ] ) {
                    case 'GETNODEIDSRESPONSE':
                        nodesArray = e.data[ 1 ];
                        console.log( 'All nodes  : ' + nodesArray );
                        psLoaderPort.postMessage( [ 'GETCHILDREN', nodesArray ] );
                        break;
                    case 'GETCHILDRENRESPONSE':
                        allChildrenMap = e.data[ 1 ];
                        console.log( 'All allChildrenMap keys  : ' + Array.from( allChildrenMap.keys() ) );
                        console.log( 'All allChildrenMap values  : ' + Array.from( allChildrenMap.values() ) );
                        psLoaderPort.postMessage( [ 'GETNODECSIDS', nodesArray ] );
                        break;
                    case 'GETNODECSIDSRESPONSE':
                        allChildrenMap = e.data[ 1 ];
                        console.log( 'All allChildrenMap CSID keys  : ' + Array.from( allChildrenMap.keys() ) );
                        console.log( 'All allChildrenMap CSID values  : ' + Array.from( allChildrenMap.values() ) );
                        port.postMessage( { action: 'FINALRESPONSE' } );
                        psLoaderPort.postMessage( [ 'CLOSE' ] );
                        close();
                        break;
                }
            };
        };
    };
};

export const getProductStructureResultProcessorWorker = () => {
    let code = processProductStructureResult.toString();
    code = code.substring( code.indexOf( '{' ) + 1, code.lastIndexOf( '}' ) );
    const blob = new Blob( [ code ], { type: 'text/javascript' } );
    return new SharedWorker( URL.createObjectURL( blob ) );
};

export default {
    processProductStructureResult,
    getProductStructureResultProcessorWorker
};
