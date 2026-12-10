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
 * @module js/mbmAlignmentInitializationService
 */
import localStrg from 'js/localStorage';

'use strict';

/*
 * @param {String} key storage key
 */
function getFromLocalStorage( key ) {
    return localStrg.get( key );
}

/*
 * @param {String} key storage key
 * @param {String} uid id of object
 * @returns {Array} scope uids
 */
function getScopes( key, uid ) {
    let scopesInfoJson = getFromLocalStorage( key );
    if( scopesInfoJson ) {
        let scopesInfo = JSON.parse( scopesInfoJson );
        if( scopesInfo[ uid ] ) {
            return scopesInfo[ uid ];
        }
    }
    return null;
}

/*
 * @param {String} key storage key
 * @param {String} uid id of object
 */
function removeScopes( key, uid ) {
    let scopes = getScopes( key, uid );
    if( scopes ) {
        let scopesInfo = {};
        scopesInfo.ccUid = uid;
        scopesInfo.scopeUids = null;
        setScopes( key, scopesInfo );
    }
}

/*
 * @param {String} key storage key
 * @param {Object} scopesInfo scope info
 */
function setScopes( key, scopesInfo ) {
    let scopesInfoJson = getFromLocalStorage( key );
    let scopeInfos;
    if( scopesInfoJson ) {
        let scopesInfoObject = JSON.parse( scopesInfoJson );
        scopesInfoObject[ scopesInfo.ccUid ] = scopesInfo.scopeUids;
        scopeInfos = scopesInfoObject;
    } else {
        scopeInfos = {};
        scopeInfos[ scopesInfo.ccUid ] = scopesInfo.scopeUids;
    }

    setIntoLocalStorage( key, scopeInfos );
}

/*
 * @param {String} key storage key
 * @param {Object} value storage value
 */
function setIntoLocalStorage( key, value ) {
    localStrg.publish( key, JSON.stringify( value ) );
}

export default {
    getFromLocalStorage,
    setIntoLocalStorage,
    setScopes,
    removeScopes,
    getScopes
};
