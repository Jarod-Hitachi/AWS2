// Copyright (c) 2022 Siemens

/**
 * This is the open service for 4G objects
 *
 * @module js/fgfOpenService
 */
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';

var exports = {};

/**
 * build parameter string for pin object delegate
 *
 * @param {String} uid - uid of the object
 * @param {String} c_uid - c_uid of the object
 * @param {String} o_uid - o_uid of the object
 * @return {String} contains concatenated parameter string
 */
export let buildInputForPinDelegate = function( uid, c_uid, o_uid ) {
    var paramString = '';
    if( uid ) {
        if( !_.startsWith( paramString, '?' ) ) {
            paramString = '?';
        }
        paramString = paramString + 'uid=' + uid + '&';
    }
    if( c_uid ) {
        if( !_.startsWith( paramString, '?' ) ) {
            paramString = '?';
        }
        paramString = paramString + 'c_uid=' + c_uid + '&';
    }
    if( o_uid ) {
        if( !_.startsWith( paramString, '?' ) ) {
            paramString = '?';
        }
        paramString = paramString + 'o_uid=' + o_uid + '&';
    }

    if( paramString.lastIndexOf( '&' ) === paramString.length - 1 ) {
        paramString = paramString.substring( 0, paramString.length - 1 ); //take out last &
    }

    return paramString;
};

/**
 * get mdl0model object type
 *
 * @param {Object} objectForOpen - View Model object
 */
export let getMdl0ModelObjectObjectType = function( objectForOpen ) {
    if( objectForOpen ) {
        let modelObject = cdm.getObject( objectForOpen.props.mdl0model_object.dbValues[0] );
        return modelObject.type;
    }
};

export default exports = {
    buildInputForPinDelegate,
    getMdl0ModelObjectObjectType
};
