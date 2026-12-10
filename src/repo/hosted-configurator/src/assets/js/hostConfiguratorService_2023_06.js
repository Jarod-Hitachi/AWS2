// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Digital Industries Software.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * The JavaDoc comments define the uses, parameters and return value of the service.
 * * Prefix Legend:
 * <UL>
 * <LI>CS - Client-Side service called by the host.</LI>
 * <LI>HS - Host-Side service called by the AW client code (i.e. JavaScript).</LI>
 * </UL>
 *
 * Configurator service to handle the uses cases related to the VCA and VCV.
 *
 * @module js/hostConfiguratorService_2023_06
 * @namespace hostConfiguratorService_2023_06
 */
import ajv from 'ajv';
import awPromiseService from 'js/awPromiseService';
import awStateService from 'js/awStateService';
import eventBus from 'js/eventBus';
import hostFactorySvc from 'js/hosting/hostFactoryService';
import hostFeedbackSvc from 'js/hosting/sol/services/hostFeedback_2015_03';
import hostServices from 'js/hosting/hostConst_Services';
import logger from 'js/logger';

/**
 * Register service.
 *
 * @member hostConfiguratorService_2023_06
 *
 * @param {awPromiseService} awPromiseService - Service to use.
 * @param {hostFactoryService} hostFactorySvc - Service to use.
 *
 * @returns {hostConfiguratorService_2023_06} Reference to service's API object.
 */

const hostingAppSelectionsObjForVariantConditionAuthoringSchema = {
    title: 'selected object in hosting app',
    type: 'array',
    items: {
        type: 'object',
        properties: {
            uid: {
                type: 'string'
            },
            displayName: {
                type: 'string'
            },
            tcFormula: {
                type: [ 'string', 'null' ]
            }
        },
        required: [
            'uid',
            'displayName',
            'tcFormula'
        ]
    }
};

const Ajv = new ajv();

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// VariantConditionAuthoringSvc
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * Create new client-side service.
 *
 *  @constructor
 *  @memberof hostConfiguratorService_2023_06
 *  @extends hostFactoryService.BaseCallableService
 */
let VariantConditionAuthoringSvc = function() {
    hostFactorySvc.getCallableService().call( this,
        hostServices.CS_VARIANT_CONDITION_AUTHORING_SVC,
        hostServices.VERSION_2023_06 );
};

VariantConditionAuthoringSvc.prototype = hostFactorySvc.extendCallableService();

/**
 * Receives incoming service call from the host.
 * <P>
 * Note: This is the service invocation trigger from the host.
 *
 * @function handleIncomingEvent
 * @memberof hostConfiguratorService_2023_06.VariantConditionAuthoringSvc
 *
 * @param {String} jsonData - JSON string with selections from the host.
 *          "{
 *              \"selectedObjects\":[
                {
                    \"uid\":\"UID-1-1-5\",
                    \"displayName\":\"FSC_Yellow\",
                    \"tcFormula\":\"[FSC_Config_Data]ExteriorColor = Yellow\"
                }]
            }"
 *
 */
VariantConditionAuthoringSvc.prototype.handleIncomingEvent = function( jsonData ) {
    try {
        if( jsonData ) {
            let inMessage = JSON.parse( jsonData );
            if( inMessage.selectedObjects ) {
                //schema validation
                let validate = Ajv.compile( hostingAppSelectionsObjForVariantConditionAuthoringSchema );
                let valid = validate( inMessage.selectedObjects );
                if( !valid ) {
                    throw validate.errors;
                } else {
                    eventBus.publish( 'Pca0HostedConfigurator.authorVariantConditions', inMessage.selectedObjects );
                }
            }
        }
    } catch ( ex ) {
        logger.error( ex );
        //send exception back to hosting application
        exports.createHostedConfiguratorExceptionProxy().fireHostEvent( ex );
    }
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// UpdateHostedCfgLocationSvc
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * Create new client-side service.
 *
 *  @constructor
 *  @memberof hostConfiguratorService_2023_06
 *  @extends hostFactoryService.BaseCallableService
 */
let UpdateHostedCfgLocationSvc = function() {
    hostFactorySvc.getCallableService().call( this,
        hostServices.CS_UPDATE_HOSTED_CFG_LOCATION_SVC,
        hostServices.VERSION_2023_06 );
};

UpdateHostedCfgLocationSvc.prototype = hostFactorySvc.extendCallableService();

/**
 * Receives incoming service call from the host.
 * <P>
 * Note: This is the service invocation trigger from the host.
 *
 * @function handleIncomingEvent
 * @memberof hostConfiguratorService_2023_06.UpdateHostedCfgLocationSvc
 *
 * @param {String} jsonData - JSON string with selections from the host.
 *          "{
                \"location\":\"teamcenter.hosting.pca\",
                \"cfgCtx\":\"UID01\",
                \"hideViews\":\"Pca0FullScreenConfiguration\"
            }"
 *
 */
UpdateHostedCfgLocationSvc.prototype.handleIncomingEvent = function( jsonData ) {
    try {
        if( jsonData ) {
            const inMessage = JSON.parse( jsonData );
            if( inMessage ) {
                const route = inMessage.location.replace( /\./g, '_' );
                //open location with given parameters from hosting app
                awStateService.instance.go( route, {
                    cfgCtx: inMessage.cfgCtx,
                    hideViews: inMessage.hideViews,
                    isReadOnly:inMessage.isReadOnly,
                    tabSequence:inMessage.tabSequence
                }, { inherit: false, reload: true } );
            }
        }
    } catch ( ex ) {
        logger.error( ex );
        //send exception back to hosting application
        exports.createHostedConfiguratorExceptionProxy().fireHostEvent( ex );
    }
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// VariantConditionAuthoringProxy
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * This class is used by the 'client' to invoke with the service implementation on the 'host'.
 *
 * @constructor
 * @memberof hostConfiguratorService_2023_06
 * @extends hostFactoryService.BaseCallableService
 */
let VariantConditionAuthoringProxy = function() {
    hostFactorySvc.getProxy().call( this,
        hostServices.HS_VARIANT_CONDITION_AUTHORING_SVC,
        hostServices.VERSION_2023_06 );
};

VariantConditionAuthoringProxy.prototype = hostFactorySvc.extendProxy();

/**
 * Process outgoing 'event' type call to the host.
 *
 * @function fireHostEvent
 * @memberof hostConfiguratorService_2023_06
 * @param {Array} inputData - selection objects array .
 */
VariantConditionAuthoringProxy.prototype.fireHostEvent = function( inputData ) {
    var payload = JSON.stringify( inputData );
    /*
    Sample JSON string payload sent to host:
    "[
        {
            \"uid\":\"UID-1-1-5\",
            \"variantFormula\":\"ExteriorColor = White\",
            \"tcFormula\":\"[FSC_Config_Data]ExteriorColor = White\"
        }
    ]"
    */
    this._invokeHostEvent( payload );
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// ApplyConfigurationProxy
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * This class is used by the 'client' to invoke with the service implementation on the 'host'.
 *
 * @constructor
 * @memberof hostConfiguratorService_2023_06
 * @extends hostFactoryService.BaseCallableService
 */
let ApplyConfigurationProxy = function() {
    hostFactorySvc.getProxy().call( this,
        hostServices.HS_APPLY_CONFIGURATION_SVC,
        hostServices.VERSION_2023_06 );
};

ApplyConfigurationProxy.prototype = hostFactorySvc.extendProxy();

/**
 * Process outgoing 'event' type call to the host.
 * @function fireHostEvent
 * @memberof hostConfiguratorService_2023_06 *
 * @param {Object} inputData - variant rule uid.
 */
ApplyConfigurationProxy.prototype.fireHostEvent = function( inputData ) {
    var payload = JSON.stringify( inputData );
    /**
     * Sample payload JSON string - "{\"variantRule\":\"SR::hVkNeuxBJWjFXD\"}"
     */
    this._invokeHostEvent( payload );
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// HostedConfiguratorExceptionProxy
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

/**
 * This class is used by the 'client' to invoke with the service implementation on the 'host'. *
 * @constructor
 * @memberof hostConfiguratorService_2023_06
 * @extends hostFactoryService.BaseCallableService
 */
let HostedConfiguratorExceptionProxy = function() {
    hostFactorySvc.getProxy().call( this,
        hostServices.HS_HOSTED_CONFIGURATOR_EXCEPTION_SVC,
        hostServices.VERSION_2023_06 );
};

HostedConfiguratorExceptionProxy.prototype = hostFactorySvc.extendProxy();

/**
 * Process outgoing 'event' type call to the host.
 * @function fireHostEvent
 * @memberof hostConfiguratorService_2023_06 *
 *@param {Array} inputData - Array of exceptions.
 */
HostedConfiguratorExceptionProxy.prototype.fireHostEvent = function( inputData ) {
    var payload = JSON.stringify( inputData );
    /**
     * Sample payload JSON string :
     *"[{
     *     \"dataPath\":\"[0]\",
     *     \"keyword\":\"required\",
     *     \"message\":\"should have required property'uid'\",
     *     \"params\":{\"missingProperty\":\"uid\"},
     *     \"schemaPath\":\"#/items/required\"
     * }]"
     */
    this._invokeHostEvent( payload );
};

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// Public Functions
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

var exports = {};

/**
 * Return a new instance of VariantConditionAuthoringSvc.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {VariantConditionAuthoringSvc} New instance of the service message API object.
 */
export let createVariantConditionAuthoringSvc = function() {
    return new VariantConditionAuthoringSvc();
};

/**
 * Return a new instance of UpdateHostedCfgLocationSvc.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {UpdateHostedCfgLocationSvc} New instance of the service message API object.
 */
export let createUpdateHostedCfgLocationSvc = function() {
    return new UpdateHostedCfgLocationSvc();
};

/**
 * Create a new VariantConditionAuthoringProxy object.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {VariantConditionAuthoringProxy} New instance of the host-side service proxy.
 */
export let createVariantConditionAuthoringProxy = function() {
    return new VariantConditionAuthoringProxy();
};

/**
 * Create a new ApplyConfigurationProxy Object.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {ApplyConfigurationProxy} New instance of the host-side service proxy.
 */
export let createApplyConfigurationProxy = function() {
    return new ApplyConfigurationProxy();
};

/**
 * Create a new HostedConfiguratorExceptionProxy Object.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {HostedConfiguratorExceptionProxy} New instance of the host-side service proxy.
 */
export let createHostedConfiguratorExceptionProxy = function() {
    return new HostedConfiguratorExceptionProxy();
};

/**
 * Register any client-side (CS) services (or other resources) contributed by this module.
 *
 * @memberof hostConfiguratorService_2023_06
 */
export let registerHostingModule = function() {
    exports.createVariantConditionAuthoringSvc().register();
    exports.createUpdateHostedCfgLocationSvc().register();
};

/**
 * Initialize this service.
 *
 * @memberof hostConfiguratorService_2023_06
 *
 * @returns {Promise} Resolved when this service is fully initialized.
 */
export let initialize = function() {
    // Subscribe event to send selections to the host.
    eventBus.subscribe( 'Pca0HostedConfigurator.saveVariantConditions', function( eventData ) {
        exports.createVariantConditionAuthoringProxy().fireHostEvent( eventData );
    } );

    // Subscribe event to send variant rule to the host.
    eventBus.subscribe( 'Pca0FullScreenConfiguration.configureContent', function( eventData ) {
        exports.createApplyConfigurationProxy().fireHostEvent( { variantRule: eventData.variantRules[ 0 ] } );
    } );

    // Subscribe event to send feedback msg to the host.
    eventBus.subscribe( 'Pca0HostedConfigurator.hostedCfgLocationLoaded', function() {
        // Construct feedback message and fire host event so that host can get feedback of location loading complete
        let feedbackProxy = hostFeedbackSvc.createHostFeedbackProxy();
        feedbackProxy.fireHostEvent( { isPageLoaded: true } );
    } );
    return awPromiseService.instance.resolve();
};

export default exports = {
    createVariantConditionAuthoringSvc,
    createUpdateHostedCfgLocationSvc,
    createVariantConditionAuthoringProxy,
    createApplyConfigurationProxy,
    createHostedConfiguratorExceptionProxy,
    registerHostingModule,
    initialize
};
