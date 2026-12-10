// Copyright (c) 2022 Siemens
/* eslint-disable no-await-in-loop */
/* global QWebChannelSync qt embedConfigDetails */

/**
 * This module provides basic hosting startup-level shared functionality APIs.
 *
 * @module js/hosting/hostSupportService
 * @namespace hostSupportService
 */
import { getBaseUrlPath } from 'app';
import AwPromiseService from 'js/awPromiseService';
import appCtxSvc from 'js/appCtxService';
import hostInteropSvc from 'js/hosting/hostInteropService';
import _ from 'lodash';
import $ from 'jquery';
import browserUtils from 'js/browserUtils';
import eventBus from 'js/eventBus';
import cfgSvc from 'js/configurationService';
import hostServices from 'js/hosting/hostConst_Services';
import { loadDependentModule } from 'js/moduleLoader';
import soaSvc from 'soa/kernel/soaService';
import logger from 'js/logger';
import 'config/hosting';
import localeService from 'js/localeService';
import messagingSvc from 'js/messagingService';
import hostConfigValues from 'js/hosting/hostConst_ConfigValues';
import conditionService from 'js/conditionService';

var urlAttributes = browserUtils.getUrlAttributes();

/**
 * {Boolean} TRUE if ... should be logged.
 */
var _debug_logHandShakeActivity = urlAttributes.logHandShakeActivity !== undefined;

/**
 * Retrieve host_type from hosting url attribute
 */
var _hostType = urlAttributes.host;

/**
 * {Boolean} TRUE if the 'host' be allowed to handle SOA requests if it also supports the required services.
 * FALSE if only the 'client' should handle SOA requests.
 */
var _soaSupportEnabled = true;

/** Flag to enable server state or not when two different servers detected */
var _enableServerStateForDiffServer = false;

/**
 * Perform an async load of the given collection of modules and have them register any of their
 * contributions.
 *
 * @param {StringArray} modulesToLoad - Array of module names to load async.
 *
 * @returns {Promise} Resolved with an array of service references that have an 'initialize' function that must be called
 * once 'handshake' and 'configuration' phases are complete.
 */
async function _loadAndRegisterModules( modulesToLoad ) {
    const servicesToInitialize = [];
    for( const moduleToLoad of modulesToLoad ) {
        const hostSvc = await loadDependentModule( moduleToLoad );
        if( hostSvc ) {
            if( hostSvc.registerHostingModule ) {
                hostSvc.registerHostingModule();
            }
            if( hostSvc.initialize ) {
                servicesToInitialize.push( hostSvc );
            }
        }
    }
    return servicesToInitialize;
}

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// Public Functions
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

var exports = {};

/**
 * This function is called by the client-side service to log a message back at the host.
 *
 * @memberof hostSupportService
 *
 * @param {String} message - Text of message to log back on the 'host'.
 */
export const log = function( message ) {
    hostInteropSvc.log( message );
};

/**
 * Setup the hosting layer now in the 'bootstrap' phase of the application starting up.
 *
 * @memberof hostSupportService
 */
export const postInit = function() {
    // await hostLogging.addHostingLogging();
    if ( _hostType ) {
        appCtxSvc.registerCtx( 'aw_host_type', _hostType );
    }
    /**
     * Check if we are being hosted within a QT/Chromium-based browser.
     * <P>
     * If so: We need to be sure it is fully initialized. To do that, we async load an QT-supplied module
     * and create a 'QWebChannelSync' object provided by that module. Ths object's <CTOR> callback assures
     * QT is fully started up. We then proceed to start the official 'handShake' phase.
     * <P>
     * If not: We are NOT in QT...Start the official 'handShake' phase assuming we are in a 'default'
     * browser.
     * <P>
     * Note: In the future (aw4.x?) this type browser-specific code should be contributed via JSON
     * configuration. However, when its the 1st instance, its hard to know the correct long-term pattern. QT
     * may be picked up by other hosts and SPLM has bought into it. So, good enough for aw4.1.
     */

    if( typeof qt !== 'undefined' ) {
        //Only NX hosting is using QT Browser, so set host type here eariler to avoid
        //unused modules loaded.
        appCtxSvc.registerCtx( 'aw_host_type', 'NX' );
        browserUtils.attachScriptToDocument( 'qrc:///qtwebchannel/qwebchannel.js', function() {
            /**
             * Check if the required 'qwebchannel' was found and that 'QWebChannelSync' is defined.
             * <P>
             * If so: Wait for it to tell use we are ready to talk.
             * <P>
             * If not: Just proceed with the 'handshake' phase normally (assuming we are using an older
             * QT version).
             */
            if( QWebChannelSync ) {
                new QWebChannelSync( qt.webChannelTransport, function( channel ) {
                    window.external = channel.objects.external;

                    if( typeof embedConfigDetails !== 'undefined' && embedConfigDetails !== null ) {
                        embedConfigDetails();
                    }

                    exports.initiateHostHandShake().then( function() {
                        appCtxSvc.registerCtx( 'aw_hosting_enabled', true );
                    }, function( err ) {
                        hostInteropSvc.log( 'postInit: QT failed\n' + err );
                    } );
                } );
            } else {
                exports.initiateHostHandShake().then( function() {
                    appCtxSvc.registerCtx( 'aw_hosting_enabled', true );
                }, function( err ) {
                    hostInteropSvc.log( 'postInit: default failed\n' + err );
                } );
            }
        } );
    } else {
        var browser = 'default';
        if ( _hostType === 'NX' && typeof window.chrome !== 'undefined' && typeof window.chrome.webview !== 'undefined' ) {
            window.external = window.chrome.webview.hostObjects.sync.browserHostObj;
            window.externalAsync = window.chrome.webview.hostObjects.browserHostObj;
            browser = 'WebView2';
        }
        exports.initiateHostHandShake().then( function() {
            appCtxSvc.registerCtx( 'aw_hosting_enabled', true );
        }, function( err ) {
            hostInteropSvc.log( `postInit: ${browser} failed\n` + err );
        } );
    }
};

/**
 * Begin host-side handshake that will cause the exchange of available services.
 * <P>
 * Note: This function is not meant to be called outside of 'postInit'. It is visible externally to aid in
 * automated testing.
 *
 * @memberof hostSupportService
 * @private
 *
 * @return {Promise} Resolved (with a simple text message) when the handshake phase is complete.
 */
export const initiateHostHandShake = function() {
    var deferred = AwPromiseService.instance.defer();

    var initialServicesToInit = [];

    /**
     * Setup to be told when handshake 'startup' (and then 'configured') steps are completed (or failed)
     */
    eventBus.subscribe( 'hosting.startup', function( success ) {
        if( _debug_logHandShakeActivity ) {
            hostInteropSvc.log( hostInteropSvc.getCurrentTime() + 'initiateHostHandShake: hosting.startup: success=' + success );
        }

        if( success ) {
            if( isSoaEnabled() ) {
                soaSvc.setSoaRedirect( exports );
            }

            /**
             * Load (and register) other 'contributed' hosting modules (services, et al.)
             * <P>
             * Note: Any of these modules may be optional based on specific host-client configuration.
             */
            var otherModulesToLoad = [];

            var hostingConfig = cfgSvc.getCfgCached( 'hosting' );

            _.forEach( hostingConfig.postHandshakeModules, function( moduleDef ) {
                let isConditionTrue = false;
                if ( typeof moduleDef.condition !== 'undefined' ) {                
                    if ( moduleDef.condition === true ) {
                        isConditionTrue = true;
                    } else if ( moduleDef.condition.length &&  moduleDef.condition.length !== 0 ) {
                        isConditionTrue = conditionService.evaluateCondition( { ctx: appCtxSvc.ctx }, moduleDef.condition );
                    }
                } else{
                    isConditionTrue = true;
                } 
                if ( isConditionTrue ) {
                    otherModulesToLoad.push( moduleDef.module );
                }
            } );

            if( _debug_logHandShakeActivity ) {
                hostInteropSvc.log( hostInteropSvc.getCurrentTime() + 'Load PostHandShake Modules are started' );
            }

            _loadAndRegisterModules( otherModulesToLoad ).then( function( servicesToInit ) {
                /**
                 * Make sure any basic hosting services are ready to process eventBus activity (if needed).
                 */
                var promises = [];

                /**
                 * Make sure contributed services are also ready to process eventBus activity (if needed).
                 */
                _.forEach( initialServicesToInit, function( hostSvc ) {
                    promises.push( initializeWrap( hostSvc ) );
                } );

                _.forEach( servicesToInit, function( hostSvc ) {
                    promises.push( initializeWrap( hostSvc ) );
                } );

                /**
                 * Wait for all the 'initialze' functions to complete.
                 */
                AwPromiseService.instance.all( promises ).then( function() {
                    initialServicesToInit = null; // Remove any refs to services (to be nice)

                    /**
                     * We are done with the client-half of the handshake startup. Start to get host
                     * configuration options.
                     */
                    if( _debug_logHandShakeActivity ) {
                        hostInteropSvc.log( hostInteropSvc.getCurrentTime() + 'Load PostHandShake Modules are completed' );
                    }
                    deferred.resolve( 'Hosting handshake completed' );
                } );
            } );
        } else {
            deferred.reject( 'Hosting handshake failed' );
        }

        if( _debug_logHandShakeActivity ) {
            eventBus.subscribe( 'hosting.configured', function() {
                hostInteropSvc.log( hostInteropSvc.getCurrentTime()+'initiateHostHandShake: hosting.configured' );
            } );
        }
    } );

    /**
     * Set the CTX flag for 'embeddedLocationView' if it is included in the URL used to launch AW.
     */
    if( urlAttributes.embeddedLocationView && urlAttributes.embeddedLocationView.trim().toLowerCase() === 'true' ) {
        appCtxSvc.registerCtx( 'embeddedLocationView', true );
    }

    /**
     * Load (and register) the 'initial' hosting modules (services, et al.).
     */
    var initialModulesToLoad = hostInteropSvc.loadClientConfiguration();

    _loadAndRegisterModules( initialModulesToLoad ).then( function( servicesToInitRet ) {
        initialServicesToInit = servicesToInitRet;

        /**
         * Tell the host that we are setup and ready to start the 'handshake' phase.
         */
        hostInteropSvc.startHostHandShake().then( function() {
            if( _debug_logHandShakeActivity ) {
                hostInteropSvc.log( hostInteropSvc.getCurrentTime( ) + 'initiateHostHandShake: startHostHandShake: success' );
            }
        }, function( err ) {
            if( _debug_logHandShakeActivity ) {
                hostInteropSvc.log( 'initiateHostHandShake: startHostHandShake: failed\n' + err );
            }

            deferred.reject( err );
        } );
    } );

    return deferred.promise;
};

/**
 * Wrap the calls to the service initialize to ensure that it doesn't break host init overall & that we report any caught exceptions.
 * 
 * @param {Object} svc - service to initialize
 * @returns {Promise} promise
 */
function initializeWrap( svc ) {
    try{
        return svc.initialize();
    }catch( err ) {
        logger.error( err );
    }
}

/**
 * Determine if the 'host' supports sending SOA requests back-n-forth through it.
 *
 * @returns {Boolean} TRUE if the 'host' supports sending SOA requests through it.
 */
export const isSoaEnabled = function() {
    return _soaSupportEnabled &&
        hostInteropSvc.isHostServiceAvailable(
            hostServices.HS_ASYNC_SOA_JSON_MESSAGE_SVC,
            hostServices.VERSION_2014_02 );
};

/**
 * Determine if request 'host' authentication service is available.
 *
 * @returns {Boolean} TRUE if request 'host' authentication service.
 */
export const isHostAuthEnabled = function () {
    return hostInteropSvc.isHostServiceAvailable (
        hostServices.HS_REQUEST_HOST_AUTH_SVC,
        hostServices.VERSION_2014_02 );
};

/**
 * @param {Boolean} enabled - TRUE if the 'host' be allowed to handle SOA requests if it also supports the
 * required services. FALSE if only the 'client' should handle SOA requests.
 */
export const setSoaSupportEnabled = function( enabled ) {
    _soaSupportEnabled = enabled;

    appCtxSvc.registerCtx( 'aw_hosting_soa_support_checked', false );
};

/**
 * Use jquery to append the custom css file for component locations to the document header
 *
 * @param {Boolean} embeddedLocationView - TRUE if the 'embedded' (no 'chrome') state should be set.
 */
export const setEmbeddedLocationView = function( embeddedLocationView ) {
    /**
     * Check if we have NOT already included the CSS
     */
    var cssInclude = $( 'link[href$="component-location-overlay.css"]:first' );

    if( embeddedLocationView ) {
        if( !cssInclude.length ) {
            $( '<link href="' + getBaseUrlPath() + '/css/component-location-overlay.css" type="text/css" rel="stylesheet" />' ).insertAfter( 'link[href$="/main.css"]:first' );
        }

        /**
         * Set the context that controls other things.
         */
        appCtxSvc.registerCtx( 'embeddedLocationView', true );
    } else {
        if( cssInclude.length ) {
            cssInclude.remove();
        }

        /**
         * Set the context that controls other things.
         */
        appCtxSvc.unRegisterCtx( 'embeddedLocationView' );
    }
};

/**
 * Check if each tunneling soa call needs to set enableServerState header.
 * Only javascrcipt ALM integration hosting and test fixture are set to true,
 * other hosting type should set it to false. 
 * 
 * @returns {Boolean} - TRUE enable server state should be set to true
 */
export const isServerStateEnabled = function () {
    if ( _enableServerStateForDiffServer )
    {
        // Special case 
        return true;
    }
     
    if ( appCtxSvc.ctx.aw_host_type === hostConfigValues.HOST_TYPE_ALM || 
        appCtxSvc.ctx.aw_host_type === hostConfigValues.HOST_TYPE_TEST_FIXTURE ) {
        return true;
    }
    return false;
};

/**
 * To set server state enabled if two different servers are detected.
 */
export const enableServerStateForDiffServer = function () {
    _enableServerStateForDiffServer = true;
};

/**
 * Call SOA service.
 *
 *
 * @param {String} serviceName - Name of the SOA service to invoke.
 *
 * @param {String} operationName - Name of the operation in the service to invoke.
 *
 * @param {Object} jsonData - Object containing the 'header' and 'body' properties of the input to the given
 *            operation.
 *
 * @returns {Promise} This promise will be 'resolved' or 'rejected' when the service is invoked and its
 *          response data is available.
 */
export const post = async function( serviceName, operationName, jsonData ) {
    const hostSoa = await loadDependentModule( 'js/hosting/bootstrap/services/hostSoa_2014_02' );
    return hostSoa.post( serviceName, operationName, jsonData );
};

/**
 * Request host authentication service.
 */
export const requestHostAuth = function () {
    const localeTextBundle = localeService.getLoadedText( 'hostingMessages' );
    loadDependentModule( 'js/hosting/bootstrap/services/hostSoa_2014_02' ).then ( ( hostSoa ) =>{
        return hostSoa.requestHostAuthentication();
    }).then ( ( result ) => {
        if ( result ) {
            const msg = localeTextBundle.HostingTimeoutAuthRequestSuccessful;
            messagingSvc.showInfo( msg );            
        }else {
            logger.error( 'Host Authentication Result Failed' );
        }
    }).catch ( (err) => { 
        logger.error( err );
        const errorMsg = localeTextBundle.HostingTimeoutAuthRequestFailure;
        messagingSvc.showError( errorMsg );
    }).finally ( () => {
        setTimeout ( ()=> {
            location.reload( false );
        }, 5000 );
    });
};

/**
 * Log each soa call time stamp to host application 
 * 
 * @param {String} operationName SOA service and operation name
 * @param {String} type Request or Response
 */
export const logSOATimeStampForHost = function( operationName, type ) {
    hostInteropSvc.log( hostInteropSvc.getCurrentTime() + 'SOA from AW Gateway: ' + type + ': ' + 'operationName=' + operationName);
};

/**
 * Log each soa call duration to host application
 * 
 * @param {Numbers} durationInSecond Time spend on SOA call
 * @param {String} operationName SOA service and operation name
 */
export const logSOATimeDurationForHost = function ( durationInSecond, operationName ) {
    hostInteropSvc.log ( 'SOA Time Spent: operationName= '+  operationName  + '( Duration: '+ durationInSecond+ ' )' );
};

/**
 * 
 * Check if the communication between host and aw is remote host or browser global functions
 * 
 * @returns {Boolean} TRUE if using 'remote hosting' APIs instead of browser global functions.
 */
export const isRemoteHostingEnabled = function () {
    return hostInteropSvc.isRemoteHostingEnabled ();
};

export default exports = {
    log,
    postInit,
    initiateHostHandShake,
    isServerStateEnabled,
    enableServerStateForDiffServer,
    isSoaEnabled,
    isRemoteHostingEnabled,
    setSoaSupportEnabled,
    setEmbeddedLocationView,
    post,
    isHostAuthEnabled,
    requestHostAuth,
    logSOATimeStampForHost,
    logSOATimeDurationForHost
};

/**
 * Disable support for PointerEvents since HammerJS does not work correctly with a browser that is being wrapped by
 * a host (that does not pass along these type events).
 * <P>
 * Note: This code must be run BEFORE HammerJS is loaded since the event support flag is checked and set during its
 * loading phase (via a self executing function).
 * <P>
 * To maintain compatibility in a hosted RAC (et al.) using IE10+ we have to drop support for 'pointer' event. This
 * will cause only mouse events to be passed to the Hammer APIs. The SWT Browser cannot pass pointer event along to
 * the browser, only mouse events.
 * 
 * This is only impacting hosting, standalone AW still need to enable pointer event support.
 * <P>
 * D-14536 - Hosting: Selection of AW items in RAC host is broken.
 */
if ( urlAttributes.ah ) {
    if( window.PointerEvent ) {
        delete window.PointerEvent;
    }
    if( window.webkitPointerEvent ) {
        delete window.webkitPointerEvent;
    }
    if( window.mozPointerEvent ) {
        delete window.mozPointerEvent;
    }
    if( window.MSPointerEvent ) {
        delete window.MSPointerEvent;
    }
    if( window.msPointerEvent ) {
        delete window.msPointerEvent;
    }
    if( window.oPointerEvent ) {
        delete window.oPointerEvent;
    }
}