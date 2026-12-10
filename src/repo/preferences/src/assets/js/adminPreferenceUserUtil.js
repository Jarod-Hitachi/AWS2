// Copyright (c) 2022 Siemens

/**
 * A service that has util methods which can be use in other js files of preferences module.
 *
 * @module js/adminPreferenceUserUtil
 */
import soaService from 'soa/kernel/soaService';
import cdmService from 'soa/kernel/clientDataModel';
import dmService from 'soa/dataManagementService';
import AwPromiseService from 'js/awPromiseService';
import editHandlerService from 'js/editHandlerService';
import appCtxSvc from 'js/appCtxService';
import _ from 'lodash';

/**
 * Flag to show whether logged-in user has System Administrator privilege or not
 */
let _isSysAdm = false;

/**
 * Flag to show whether logged-in user has Group Administrator privilege or not
 */
let _isGroupAdm = false;

/**
 * This flag is initialized when the Preference page is reloaded. This flag
 * also decides whether logged-in user privilege has already been fetched or not
 */
let _isInitialized = false;

/**
 * This is a preferences context
 */
const preferenceCtxString = 'tcadmconsole.preferences';

/**
 * Async method to set logged-in user privilege
 *
 * @return {Promise} _isInitialized
 */
export const setUserPrivilege = function() {
    if( !_isInitialized ) {
        return exports.setSystemAdmin().then( function() {
            return exports.setGroupAdmin().then( function() {
                _isInitialized = true;
                return _isInitialized;
            } );
        } );
    }
    let deferred = AwPromiseService.instance.defer();
    deferred.resolve();
    return deferred.promise;
};

/**
 * Async method to fetch and set System Administrator privilege for logged-in user.
 *
 * @return {Promise} _isInitialized
 */
export const setSystemAdmin = function() {
    let propName = 'privilege';

    // Get group id
    let group = cdmService.getUserSession().props.group.dbValues[ 0 ];

    // Check whether group MO has 'privilege' property loaded or not
    let modelObject = cdmService.getObject( group );
    if( modelObject && modelObject.modelType.propertyDescriptorsMap.hasOwnProperty( propName ) && modelObject.props && modelObject.props.hasOwnProperty( propName ) ) {
            _isSysAdm = parseInt( modelObject.props[ propName ].dbValues[ 0 ] ) !== 0;
        let deferred = AwPromiseService.instance.defer();
            deferred.resolve( _isSysAdm );
            return deferred.promise;
        }

    let propPromise = dmService.getProperties( [ group ], [ propName ] );
    return propPromise.then( function( response ) {
        if( response?.modelObjects ) {
            // true means that group has system administration privilege, and so all the members
            // of this group also have system administration privilege.
            _isSysAdm = parseInt( response.modelObjects[ group ].props[ propName ].dbValues[ 0 ] ) !== 0;
            return _isSysAdm;
        }
        else{
            return false;
        }
    } );
};

/**
 * Async method to fetch and set Group Administrator privilege for logged-in user.
 *
 * @return {Promise} _isGroupAdm
 */
export const setGroupAdmin = function() {
    let propName = 'ga';
    let groupMember = cdmService.getUserSession().props.fnd0groupmember.dbValues[ 0 ];

    // Check whether group MO has 'privilege' property loaded or not
    let modelObject = cdmService.getObject( groupMember );
    if( modelObject ) {
        if( modelObject.modelType.propertyDescriptorsMap.hasOwnProperty( propName ) && modelObject.props && modelObject.props.hasOwnProperty( propName ) ) {
            _isGroupAdm = parseInt( modelObject.props[ propName ].dbValues[ 0 ] ) !== 0;
            let deferred = AwPromiseService.instance.defer();
            deferred.resolve( _isGroupAdm );
            return deferred.promise;
        }
    }

    let propPromise = dmService.getProperties( [ groupMember ], [ propName ] );
    return propPromise.then( function( response ) {
        if( response?.modelObjects ) {
            // true means that group has system administration privilege, and so all the members
            // of this group also have system administration privilege.
            _isGroupAdm = parseInt( response.modelObjects[ groupMember ].props[ propName ].dbValues[ 0 ] ) !== 0;
            return _isGroupAdm;
        }
        else{
            return false;
        }
    } );
};

/**
 * Getter for _isSysAdm
 *
 * @return {Boolean} _isSysAdm
 */
export const isSystemAdmin = function() {
    return _isSysAdm;
};

/**
 * Getter for _isInitialized
 *
 * @return {Boolean} _isInitialized
 */
export const isInitialized = function() {
    return _isInitialized;
};

/**
 * Sets isInitialized
 * @param {Boolean} isInitialized new value for inititialized
 */
export const setIsInitialized = function( val ) {
    _isInitialized = val;
};

/**
 * Getter for _isGroupAdm
 *
 * @return {Boolean} _isGroupAdm
 */
export const isGroupAdmin = function() {
    return _isGroupAdm;
};

/**
 * Resets the states for _isSysteAdm, _isGroupAdm, and _isInitialized
 */
export const resetStates = function() {
    _isSysAdm = false;
    _isGroupAdm = false;
    _isInitialized = false;
};

/**
 * Resets the states for _isInitialized
 */
export const resetIsInitialized = function() {
    _isInitialized = false;
};
/**
 * convert the string to boolean.
 * @param  {String}  strValue - "true" or "false"
 *
 * @return {Boolean} true\false
 */
export const convertToBoolean = function( strValue ) {
    return _.isBoolean( strValue ) ? strValue : strValue !== 'false';
};

/**
 * Common method to process response and return err object
 * @param  {Object}  response - response from SOA
 *
 * @return {Object} 'error' object
 */
export const handleSOAResponseError = function( response ) {
    let err;
    if( response?.partialErrors ) {
        err = soaService.createError( response );
        err.message = '';
        _.forEach( response.partialErrors, function( partialError ) {
            _.forEach( partialError.errorValues, function( object ) {
                err.message += '<BR/>';
                err.message += object.message;
            } );
        } );
    }
    return err;
};

/**
 * Return rejection Promise object from err object
 * @param  {Object}  err - 'error' object
 *
 * @return {Promise} 'rejection' Promise
 */
export const getRejectionPromise = function( err ) {
    let deferred = AwPromiseService.instance.defer();
    deferred.reject( err );
    return deferred.promise;
};

export const getResolvePromise = function(){
    let deferred = AwPromiseService.instance.defer();
    deferred.resolve();
    return deferred.promise;
};

/**
 * Checks whether summary panel has unsaved edits.
 *
 * @return {boolean} - true if there are any unsaved edits eg dialog\page is dirty
 */
export const checkUnsavedEdits = function() {
    let prefEditHandler = editHandlerService.getEditHandler( 'PREF_EDIT_CONTEXT' );
    return prefEditHandler?.editInProgress() && prefEditHandler?.isDirty();
};

/**
 * Handles unsave edits by showing confirmation panel through edit handler.
 * @param  {Object}  prefCtx - preferences context object for preferences page
 *
 */
export const handleUnsavedEdits = function( prefCtx ) {
    let prefEditHandler = editHandlerService.getEditHandler( 'PREF_EDIT_CONTEXT' );
    if( prefEditHandler?.editInProgress() && prefEditHandler?.isDirty() ) {
        prefEditHandler.setResetPWA( true );
        editHandlerService.setActiveEditHandlerContext( 'PREF_EDIT_CONTEXT' );
        editHandlerService.leaveConfirmation().then( function() {
            let ctxeditInProgress = appCtxSvc.getCtx( preferenceCtxString );
            const newctxEdit = { ...ctxeditInProgress };
            if( ctxeditInProgress.editInProgress ) {
                newctxEdit.editInProgress = false;
            }
            appCtxSvc.updateCtx( preferenceCtxString, newctxEdit );
        } );
    }
};

export const getUserSession = function() {
    return cdmService.getUserSession();
};

const exports = {
    setUserPrivilege,
    setSystemAdmin,
    setGroupAdmin,
    isSystemAdmin,
    isInitialized,
    setIsInitialized,
    isGroupAdmin,
    resetStates,
    resetIsInitialized,
    convertToBoolean,
    handleSOAResponseError,
    getRejectionPromise,
    getResolvePromise,
    checkUnsavedEdits,
    handleUnsavedEdits,
    getUserSession
};
export default exports;
