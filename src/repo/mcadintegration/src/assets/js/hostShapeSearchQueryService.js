// Copyright (c) 2022 Siemens

/**
 * Service to assist in creating and sending {HostQueryMessage} objects.
 *
 * @module js/hostShapeSearchQueryService
 * @namespace hostShapeSearchQueryService
 */
import { loadDependentModule } from 'js/moduleLoader';
import hostInteropSvc from 'js/hosting/hostInteropService';
import hostQueryFactorySvc from 'js/hosting/hostQueryFactoryService';
import hostQuerySvc1 from 'js/hosting/sol/services/hostQuery_2015_10';
import cdm from 'soa/kernel/clientDataModel';
import _ from 'lodash';
import logger from 'js/logger';
import hostServices from 'js/hosting/hostConst_Services';
import cfgSvc from 'js/configurationService';
import browserUtils from 'js/browserUtils';
import declUtils from 'js/declUtils';
import 'config/hosting';

/**
 * Map of messageId to the {HostQueryHandler} regististed to handle it when the 'host' responds from an async request.
 */
var _messageIdToResponseHandlerMap = {};

/**
 * Object data field to hold a model object
 */
var OBJECT_DATA_FIELD = 'object';

/**
 * Is supported data field
 */
var IS_SUPPORTED_DATA_FILED = 'isSupported';

/**
 * TRUE if more detailed activitiy should be logged.
 */
var _debug_logQueryActivity = browserUtils.getUrlAttributes().logQueryActivity !== undefined;

/**
 * Cache of hostQuery 'handlers'.
 */
var _map_query_to_handler = {};

/**
 * Query id for 'IsQueryHandlerAvailable' query.
 * <P>
 * This query can go either from Host -> Client or Client -> Host and asks the other side if it has a handler for a
 * given query id.
 * <P>
 * The input is a string with key 'QueryId' and value of the query id to check.
 * <P>
 * The return value is a boolean with a key of 'HasQueryHandler'
 */
var IS_QUERY_HANLDER_AVAILABLE_ID = 'com.siemens.splm.client.hosted.IsShapeSearchQueryHandlerAvailable';

/**
 * Check if passed in objects are supported for the passed in command.
 *
 * @param {String} commandId - Command id to check if supported for.
 *
 * @param {IModelObjectArray} modelObjects - The model objects to check if they are supported.
 *
 * @return {MapUidToIsSupported} The model object UID to boolean indicating if they are supported.
 */
function _areObjectsSupported( commandId, modelObjects ) {
    var results = {};

    var queryId = _getQueryIdForCommand( commandId );

    if( queryId ) {
        // Build list of input data from the list of model objects to check
        var dataObjects = [];

        _.forEach( modelObjects, function( modelObject ) {
            var dataObject = hostQueryFactorySvc.createEditableData();

            var queryModelObject = hostQueryFactorySvc.createModelObject( modelObject.uid, modelObject.type );

            dataObject.setData( OBJECT_DATA_FIELD, queryModelObject );

            dataObjects.push( dataObject );
        } );

        // Create the input query
        var hostQuery = hostQueryFactorySvc.createMessageWithID( queryId, dataObjects );

        // Send the query to the host
        var response = exports.sendQueryToHost( hostQuery );

        // Parse the query response
        if( response ) {
            var responseData = response.getData();

            _.forEach( responseData, function( data ) {
                var queryModelObject = data.getField( OBJECT_DATA_FIELD );

                var uid = queryModelObject.getObjectUid();

                var modelObject = cdm.getObject( uid );

                if( modelObject ) {
                    var isSupported = data.getField( IS_SUPPORTED_DATA_FILED );

                    results[ uid ] = isSupported;
                }
            } );
        }
    } else {
        logger.error( 'No supported query for command: ' + commandId );
    }

    return results;
}

/**
 * Get the query id associated with the passed in command id
 *
 * @param {String} commandId - Command id
 *
 * @return {String} query id for the command (or null)
 */
function _getQueryIdForCommand( commandId ) {
    var hostingConfig = cfgSvc.getCfgCached( 'hosting' );

    var queryId = null;

    _.forEach( hostingConfig.queries, function( value, key ) {
        if( value.commandId === commandId ) {
            queryId = key;
            return false;
        }
    } );

    return queryId;
}

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// IsQuerySupportedQueryHandler
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * This {HostQueryHandler} allows simple check of support for a given quiey ID by the 'host'.
 *
 * @constructor
 * @memberof hostShapeSearchQueryService
 *
 * @extends {hostQueryFactoryService.HostQueryHandler}
 */
var IsQuerySupportedQueryHandler = function() {
    hostQueryFactorySvc.getHandler().call( this );
};

IsQuerySupportedQueryHandler.prototype = hostQueryFactorySvc.extendHandler();

/**
 * Handle an incomming query from the 'host'.
 *
 * @memberof hostShapeSearchQueryService.IsQuerySupportedQueryHandler
 *
 * @param {HostQueryMessage} inputMessage - The input message from the 'host'.
 *
 * @return {HostQueryMessage} The {HostQueryMessage} to send back to 'host' containing any details resulting
 * from handling the query.
 */
IsQuerySupportedQueryHandler.prototype.handleQuery = function( inputMessage ) {
    var dataObjects = inputMessage.queryData;

    if( !_.isEmpty( dataObjects ) ) {
        var queryIdDataObject = dataObjects[ 0 ];

        var queryId = queryIdDataObject.getField( 'QueryId' );
        if( queryId ) {
            try {
                if( queryIdDataObject ) {
                    var searchCriteria = null;
                    var targetState = 'teamcenter_search_shapesearch';
                    var fileTicket = queryIdDataObject.dataFields.GeolusXMLfmsTicket;
                    var searchUID = queryIdDataObject.dataFields.GeolusSearchUID;
                    var searchDisplayName = queryIdDataObject.dataFields.SearchDisplayName;
                    if( fileTicket ) {
                        if( !searchDisplayName ) {
                            searchDisplayName = fileTicket;
                        }

                        searchCriteria = 'FMSTICKETASSEARCHSTRING__' + fileTicket;
                    } else if( searchUID ) {
                        if( !searchDisplayName ) {
                            searchDisplayName = searchUID;
                        } else if( searchDisplayName === 'Shape Search with UID' ) {
                            searchDisplayName = searchUID;
                        }
                        searchCriteria = searchUID;
                    }

                    if( searchCriteria ) {
                        declUtils.loadDependentModule( 'js/Awp0ShapeSearchService' )
                            .then( function( shapeSearchService ) {
                                shapeSearchService.doShapeSearch( targetState, searchCriteria, searchDisplayName );
                            } );
                        
                    }
                }
            } catch ( ex ) {
                logger.error( ex );
            }

            var isHandled = hostInteropSvc.isQueryHandled( queryId );

            var responseData = hostQueryFactorySvc.createEditableData();

            responseData.setData( 'HasQueryHandler', isHandled );

            return hostQueryFactorySvc.createResponseMessage( inputMessage, [ responseData ] );
        }
    }

    return null;
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// Public Functions
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

var exports = {};

/**
 * Return a new instance of this class.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @returns {HostQueryData} New initialized instance of this class.
 */
export let createIsQuerySupportedQueryHandler = function() {
    return new IsQuerySupportedQueryHandler();
};

/**
 * Get the {HostQueryHandler} registed for the given ID.
 *
 * @param {String} queryId - ID of the {HostQueryHandler} to return.
 *
 * @returns  {HostQueryHandler} The handler registed for the given ID.
 */
export let getQueryHandler = async function( queryId ) {
    var hostingConfig = cfgSvc.getCfgCached( 'hosting' );

    var handlerInfo = hostingConfig.queries[ queryId ];

    if( handlerInfo ) {
        if( _map_query_to_handler[ queryId ] ) {
            return _map_query_to_handler[ queryId ];
        }

        /**
         * TODO: The delayed loading only works if handler can be loaded async. However, the current code
         * assumes 'sync' return of the handler.
         */
        // <PRE>
        // if( handlerInfo.module ) {
        //     var deferred = AwPromiseService.instance.defer();
        //     requirejs( handlerInfo.module, function() {
        //         var handlerSvc = AwInjectorService.instance.get( handlerInfo.service );
        //         ...
        //         deferred.resolve( handler );
        //     } );
        //
        //     return deferred.promise;
        // }
        // </PRE>

        const handlerSvc = await loadDependentModule( handlerInfo.module );

        if( handlerSvc ) {
            var handler;

            if( handlerSvc[ handlerInfo.constructor ] ) {
                handler = handlerSvc[ handlerInfo.constructor ]();
            }

            if( handler ) {
                _map_query_to_handler[ queryId ] = handler;

                return handler;
            }

            logger.warn( 'hostShapeSearchQueryService' + ':' + 'Invalid handler constructor' + '\n' +
                JSON.stringify( handlerInfo, null, 2 ) );
        } else {
            logger.warn( 'hostShapeSearchQueryService' + ':' + 'Handler service not found' + '\n' +
                JSON.stringify( handlerInfo, null, 2 ) );
        }
    }

    return null;
};
/**
 * Send multiple {HostQueryMessage} objects to the 'host'.
 *
 * @param {HostQueryMessageArray} queries - A collection of {HostQueryMessage} to send to the 'host'.
 *
 * @return {HostQueryMessageArray} The responses from the 'host'.
 */
export let sendQueriesToHost = function( queries ) {
    if( exports.canQueryHost() ) {
        return hostQuerySvc1.createHostQueryProxy().callHostMethod( queries );
    }

    return null;
};

/**
 * Send a {HostQueryMessage} object to the 'host'.
 *
 * @param {HostQueryMessage} query - The {HostQueryMessage} to send to the 'host'.
 *
 * @return {HostQueryMessage} The responses from the 'host'.
 */
export let sendQueryToHost = function( query ) {
    var responses = exports.sendQueriesToHost( [ query ] );

    if( !_.isEmpty( responses ) ) {
        return responses[ 0 ];
    }

    return null;
};

/**
 * Send an async query to the 'host'.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @param {HostQueryMessage} query -
 * @param {HostQueryAsyncResponseHandler} responseHandler -
 */
export let sendAsyncQueryToHost = function( query, responseHandler ) {
    if( exports.canQueryHost() ) {
        _messageIdToResponseHandlerMap[ query.getMessageId() ] = responseHandler;

        hostQuerySvc1.createHostQueryProxy().fireHostEvent( query );
    }
};

/**
 * Is it possible to send queries to the 'host'.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @return {Boolean} TRUE if the 'host' supports receiving {HostQueryMessage} calls.
 */
export let canQueryHost = function() {
    return hostInteropSvc.isHostServiceAvailable(
        hostServices.HS_INTEROPQUERY_SVC,
        hostServices.VERSION_2015_10
    );
};

/**
 * Check if the 'host' has a handler for the given query.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @param {String} queryId - The ID of query to check.
 *
 * @return {Boolean} TRUE if the 'host' has a handler for the given query ID.
 */
export let canHostHandleQuery = function( queryId ) {
    var hostHasHandler = false;

    // Verify the host supports queries
    if( exports.canQueryHost() ) {
        // Query the host to check if it supports the passed in query id
        var data = hostQueryFactorySvc.createEditableData();

        data.setData( 'QueryId', queryId );

        var dataObjects = [];

        dataObjects.push( data );

        var queryMessage = hostQueryFactorySvc.createMessageWithID( IS_QUERY_HANLDER_AVAILABLE_ID, dataObjects );

        // Send query to host
        var response = exports.sendQueryToHost( queryMessage );

        if( !_.isEmpty( response ) ) {
            // Check the response data to see if the query is supported.
            var responseData = response.getData();

            if( !_.isEmpty( responseData ) ) {
                var dataObject = responseData[ 0 ];

                if( dataObject.hasField( 'HasQueryHandler' ) ) {
                    hostHasHandler = dataObject.getField( 'HasQueryHandler' );
                }
            }
        }
    }

    return hostHasHandler;
};

/**
 * Handle an async query response.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @param {HostQueryMessage} queryResponse - The query response to handle.
 */
export let handleQueryResponse = function( queryResponse ) {
    var msgId = queryResponse.getMessageId();

    var responseHandler = _.get( _messageIdToResponseHandlerMap, msgId, null );

    if( responseHandler ) {
        responseHandler.handleQueryResponse( queryResponse );

        // Remove the handler after the response is received
        delete _messageIdToResponseHandlerMap[ msgId ];
    } else {
        logger.warn( 'No host query handler found for query id: ' + queryResponse.getQueryId() + ' with message id: ' + msgId );
    }
};

/**
 * Checks if a query exists to check which objects the host currently supports for the passed in command id.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @param {String} commandId - Command to check
 *
 * @return {Boolean} TRUE if a query exists
 */
export let isQueryAvailableForCommand = function( commandId ) {
    if( exports.canQueryHost() ) {
        var queryId = _getQueryIdForCommand( commandId );

        if( _debug_logQueryActivity ) {
            logger.info( 'Command id ' + commandId + ' has query id of ' + queryId );
        }

        return queryId && exports.canHostHandleQuery( queryId );
    }

    return false;
};

/**
 * Check if one or more of the passed in objects are supported for the passed in command.
 *
 * @memberof hostShapeSearchQueryService
 *
 * @param {String} commandId - Command id to check if supported for.
 *
 * @param {ImodelObjectArray} modelObjects - The objects to check if they are supported.
 *
 * @return {Boolean} TRUE if one or more of the objects are supported for the command.
 */
export let areAnyObjectsSupported = function( commandId, modelObjects ) {
    var anySupported = false;

    var supportedResults = _areObjectsSupported( commandId, modelObjects );

    _.forEach( supportedResults, function( entry ) {
        if( entry === 'true' ) {
            anySupported = true;
        }
    } );

    return anySupported;
};

// ---------------------------------------------------------------------------------

/**
 * Register any client-side (CS) services (or other resources) contributed by this module.
 *
 * @memberof hostShapeSearchQueryService
 */
export let registerHostingModule = function() {
    //
};

export default exports = {
    createIsQuerySupportedQueryHandler,
    getQueryHandler,
    sendQueriesToHost,
    sendQueryToHost,
    sendAsyncQueryToHost,
    canQueryHost,
    canHostHandleQuery,
    handleQueryResponse,
    isQueryAvailableForCommand,
    areAnyObjectsSupported,
    registerHostingModule
};
