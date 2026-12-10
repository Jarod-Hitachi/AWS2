// @<COPYRIGHT>@
// ===========================================================================
// Copyright 2018.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ===========================================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * A service that manages the delete of preferences.<br>
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/deletePreferencesService
 */

import adminPreferenceUserUtil from 'js/adminPreferenceUserUtil';
import appCtxSvc from 'js/appCtxService';
import soaService from 'soa/kernel/soaService';
import AwPromiseService from 'js/awPromiseService';
import msgService from 'js/messagingService';
import localeService from 'js/localeService';
import eventBus from 'js/eventBus';
import _ from 'lodash';

var _localTextBundle = null;

/**
  * Set the delete preference context for display of commands.
  * @param {Object} selectedPreference the selected preference in the table.
  */
export const setDeleteCtx = function(selectedPreference) {
    let canDeleteInstance = false;
    let canDeleteDefinition = false;
    if( !_.isUndefined( selectedPreference ) && selectedPreference !== null && selectedPreference !== '' ) {
        const systemAdmin = adminPreferenceUserUtil.isSystemAdmin();
        const groupAdmin = adminPreferenceUserUtil.isGroupAdmin();
        const prefLocation = selectedPreference.props.prf1Location.dbValue;

        if( systemAdmin ) {
            canDeleteDefinition = true;
            if(selectedPreference.props.prf1Location.displayValues[ 0 ] !== _localTextBundle.None){
                canDeleteInstance = true;
            }
        } else if (groupAdmin && (prefLocation === 'Group' || prefLocation === 'Role')) {
            canDeleteInstance = true;
        } else if (prefLocation.startsWith('User')) {
            canDeleteInstance = true;
            }
        if (canDeleteInstance && prefLocation === 'COTS') {
                                 canDeleteInstance = false;
                 canDeleteDefinition = false;
             }
    }
    appCtxSvc.updatePartialCtx( 'tcadmconsole.preferences.canDeleteInstance', canDeleteInstance );
    appCtxSvc.updatePartialCtx( 'tcadmconsole.preferences.canDeleteDefinition', canDeleteDefinition );
};

/**
  * Show delete warning for preference definition.
  * @param {Object} data data object
  * @param {Object} selectedPreference the selected preference in the table.
  * @param {Object} prefCtx context for the preferences page
  *
  * @return {Promise} show delete warning.
  */
export const confirmDeletePreferenceDefinition = function( data, selectedPreference, prefCtx ) {
    var deferred = AwPromiseService.instance.defer();

    var hasUnsavedEdits = adminPreferenceUserUtil.checkUnsavedEdits();
    if( hasUnsavedEdits ) {
        adminPreferenceUserUtil.handleUnsavedEdits( prefCtx );
    } else {
        var localTextBundle = localeService.getLoadedText( 'preferenceMessages' );
        var msg = localTextBundle.deleteDefinitionWarning;
        msg = msg.replace( '{0}', selectedPreference.props.prf1Name.dbValue );
        showDeleteWarning( data, deferred, msg );
    }
    return deferred.promise;
};

/**
  * Show delete warning for preference instance.
  * @param {Object} data data object
  * @param {Object} selectedPreference the selected preference in the table.
  * @param {Object} prefCtx context for the preferences page
  *
  * @return {Promise} show delete warning.
  */
export const confirmDeletePreferenceInstance = function( data, selectedPreference, prefCtx ) {
    var deferred = AwPromiseService.instance.defer();

    var hasUnsavedEdits = adminPreferenceUserUtil.checkUnsavedEdits();
    if( hasUnsavedEdits ) {
        adminPreferenceUserUtil.handleUnsavedEdits( prefCtx );
    } else {
        var localTextBundle = localeService.getLoadedText( 'preferenceMessages' );
        var msg = localTextBundle.deleteInstanceWarning;
        msg = msg.replace( '{0}', selectedPreference.props.prf1Location.displayValues[ 0 ] );
        msg = msg.replace( '{1}', selectedPreference.props.prf1Name.dbValue );
        showDeleteWarning( data, deferred, msg );
    }
    return deferred.promise;
};

/**
  * Show delete warning message
  *
  * @param {Object} data - the data
  * @param {Object} deferred - the deferred
  * @param {Object} msg - Warning message
  */
function showDeleteWarning( data, deferred, msg ) {
    var buttons = [ {
        addClass: 'btn btn-notify',
        text: data.i18n.cancel,
        onClick: function( $notify ) {
            $notify.close();
        }
    }, {
        addClass: 'btn btn-notify',
        text: data.i18n.delete,
        onClick: function( $notify ) {
            $notify.close();
            deferred.resolve();
        }
    } ];
    msgService.showWarning( msg, buttons );
}

/**
  * Delete a preference definition and refresh the table.
  * @param {Object} selectedPreference the selected preference in the table.
  *
  * @return {Promise} delete definition.
  */
export const deletePreferenceDefinition = function( selectedPreference ) {
    var deletePreferencesDefinitionIn = {
        preferenceNames: [
            selectedPreference.props.prf1Name.dbValue
        ],
        deleteAllCustomDefinitions: false
    };
    return soaService
        .postUnchecked( 'Administration-2012-09-PreferenceManagement', 'deletePreferenceDefinitions', deletePreferencesDefinitionIn )
        .then( function( response ) {
            var err = adminPreferenceUserUtil.handleSOAResponseError( response );
            if( !_.isUndefined( err ) ) {
                return adminPreferenceUserUtil.getRejectionPromise( err );
            }
            appCtxSvc.ctx.selected = null;
            eventBus.publish( 'primaryWorkarea.reset' );
            return adminPreferenceUserUtil.getResolvePromise();
        } );
};

/**
  * Delete a preference instance and refresh the table.
  * @param {Object} selectedPreference the selected preference in the table.
  *
  * @return {Promise} delete instance.
  */
export const deletePreferenceInstance = function( selectedPreference ) {
    var selectedLocation = selectedPreference.props.prf1Location.dbValue;

    var deletePreferencesAtLocationIn = {
        deletePreferencesAtLocationIn: [ {
            location: exports.getLocationInput( selectedLocation ),
            preferenceNames: [ selectedPreference.props.prf1Name.dbValue ]
        } ]
    };
    return soaService
        .postUnchecked( 'Administration-2012-09-PreferenceManagement', 'deletePreferencesAtLocations', deletePreferencesAtLocationIn )
        .then( function( response ) {
            var err = adminPreferenceUserUtil.handleSOAResponseError( response );
            if( !_.isUndefined( err ) ) {
                return adminPreferenceUserUtil.getRejectionPromise( err );
            }
            appCtxSvc.ctx.selected = null;
            eventBus.publish( 'primaryWorkarea.reset' );
            eventBus.publish( 'Preferences.updateUserOverrideCriteriaCtx' );
            return adminPreferenceUserUtil.getResolvePromise();
        } );
};

export const getLocationInput = function( selectedLocation ) {
    var groupUID = appCtxSvc.getCtx( 'groupUID' );
    var userUID = appCtxSvc.getCtx( 'userUID' );
    var roleUID = appCtxSvc.getCtx( 'roleUID' );
    let OrgObject = {};

    if( selectedLocation.startsWith( 'Site' ) ) {
        var siteLoc = 'Site';

        return { location: siteLoc };
    }

    if( selectedLocation.startsWith( 'Group' ) ) {
        OrgObject = {
            type : 'Group',
            uid : groupUID
        };
    } else if( selectedLocation.startsWith( 'Role' ) ) {
        OrgObject = {
            type : 'Role',
            uid : roleUID
        };
    } else if( selectedLocation.startsWith( 'User' ) ) {
        OrgObject = {
            type : 'User',
            uid : userUID
        };
    }
    return { object: OrgObject };
};


_localTextBundle = localeService.getLoadedText( 'preferenceMessages' );

const exports = {
    setDeleteCtx,
    confirmDeletePreferenceDefinition,
    confirmDeletePreferenceInstance,
    deletePreferenceDefinition,
    deletePreferenceInstance,
    getLocationInput
};
export default exports;
