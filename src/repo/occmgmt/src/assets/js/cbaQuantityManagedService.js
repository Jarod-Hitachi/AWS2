// Copyright (c) 2023 Siemens

/**
 * Service defines functionality summary and exploded lines for cadbomalignment module.
 * @module js/cbaQuantityManagedService
 */

import cdmSvc from 'soa/kernel/clientDataModel';

/**
 * Checks if object is summary line/ child of summary line or not
 * 
 * @param {object} modelObject - loaded viewModelObject from ACE Tree
 * @return {Boolean} - verdict TRUE, if input modelObject is quantity managed node or children of qty managed node. FALSE otherwise. 
 */
let isQuantityManagedLine = function( modelObject ) {
    let parentObj = modelObject;
    if( !parentObj.props ) {
        return false;
    }
    do {
        if( parentObj.props.awb0QuantityManaged && parentObj.props.awb0QuantityManaged.dbValues && parentObj.props.awb0QuantityManaged.dbValues.length > 0 && parentObj.props.awb0QuantityManaged.dbValues[ 0 ] === '1' ) {
            return true;
        }
        if( parentObj.props.awb0Parent && parentObj.props.awb0Parent.dbValues && parentObj.props.awb0Parent.dbValues.length > 0 ) {
            let parentUid = parentObj.props.awb0Parent.dbValues[ 0 ];
            parentObj = cdmSvc.getObject( parentUid );
        } else {
            return false;
        }
    } while( parentObj && parentObj.props );

    return false;
};

/**
 * Get exploded lines CSIDs for passed modelObject
 * 
 * @param {object} summaryLine Summary line object for which exploded line CSIDs to fetch
 * @returns {array} List of exploded lines for given summaryLine object, if not summaryLine then return empty array
 */
let getExplodedCSIDs = function( summaryLine ) {
    return summaryLine?.props?.awb0ExplodedLineCSIDs?.dbValues ? summaryLine.props.awb0ExplodedLineCSIDs.dbValues : [];
};

const exports = {
    isQuantityManagedLine,
    getExplodedCSIDs
};

export default exports;
