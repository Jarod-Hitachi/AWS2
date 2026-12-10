// Copyright (c) 2024 Siemens

/**
 * Service defines functionality related to automated updates
 * @module js/cbaAutomatedUpdateService
 */

import _ from 'lodash';
import occmgmtUtils from 'js/occmgmtUtils';
import CadBomOccurrenceAlignmentUtil from 'js/CadBomOccurrenceAlignmentUtil';
import viewModelObjectSvc from 'js/viewModelObjectService';
import cbaConstants from 'js/cbaConstants';
import cdmSvc from 'soa/kernel/clientDataModel';

/**
 * Update OccContext after automated update
 * @param { object } occContext - OccContext to update
 * @param { object } topNode - new top node 
 */
export const updateOccContextPostAutomatedUpdate = function( occContext, topNode ) {
    if( topNode && occContext.value.currentState.uid && topNode.uid !== occContext.value.currentState.uid ) {
        let occContextValue = { ...occContext.value };
        occContextValue.currentState.uid = topNode.uid;
        delete occContextValue.currentState.pci_uid;
        delete occContextValue.currentState.t_uid;

        occContext.update( occContextValue );

        const isTargetUpdated = occContext.viewKey === cbaConstants.CBA_TRG_CONTEXT;
        let currentState = {};
        if( isTargetUpdated ) {
            currentState.uid2 = topNode.uid;
            currentState.t_uid2 = undefined;
            currentState.trg_uid = undefined;
            currentState.o_uid2 = undefined;
        } else{
            currentState.uid = topNode.uid;
            currentState.t_uid = undefined;
            currentState.src_uid = undefined;
            currentState.o_uid = undefined;
        }
        CadBomOccurrenceAlignmentUtil.addParametersOnUrl( currentState );
    }
};

/**
 * Process automated update response
 * @param { object } response Automated update respose
 * @param { object } commandContext Command context from where autoated update performed
 * @returns { object } new revision of target top
 */
export const processAutomatedUpdateResponse = function( response, commandContext ) {
    let updatedModelObject;
    if( response && commandContext?.cbaContext ) {
        const isDBOMToEBOMAutoUpdate = commandContext.contextKey === cbaConstants.CBA_SRC_CONTEXT;
        let targetStructure = isDBOMToEBOMAutoUpdate ? commandContext.cbaContext.trgStructure : commandContext.cbaContext.srcStructure;
        if( !targetStructure ) {
            return updatedModelObject;
        }

        let targetItemId = targetStructure?.props?.item_id?.dbValues[0];
        let targetItemRev = targetStructure.props.item_revision_id.dbValues[0];

        if( !targetItemId || !targetItemRev ) {
            return updatedModelObject;
        }

        let modelObjects = response.modelObjects;
        for ( const uid in modelObjects ) {
            if ( Object.hasOwnProperty.call( modelObjects, uid ) ) {
                const modelObject = modelObjects[uid];
                if( _.get( modelObject, 'props.item_revision_id' ) ) {
                    if( targetItemId === _.get( modelObject, 'props.item_id.dbValues[0]' ) &&
                    targetItemRev !== _.get( modelObject, 'props.item_revision_id.dbValues[0]' ) ) {
                        updatedModelObject = modelObject;
                        break;
                    }
                }
            }
        }

        if( updatedModelObject ) {
            let viewModelObject = viewModelObjectSvc.constructViewModelObjectFromModelObject( cdmSvc.getObject( updatedModelObject.uid ), null );

            const srcOrTrgStructure = isDBOMToEBOMAutoUpdate ? 'trgStructure' : 'srcStructure';
            occmgmtUtils.updateValueOnCtxOrState( srcOrTrgStructure, viewModelObject, commandContext.cbaContext );
            occmgmtUtils.updateValueOnCtxOrState( srcOrTrgStructure, viewModelObject, 'cbaContext' );
        }
    }
    return updatedModelObject;
};
/**
 * CBA Automated Update Service
 */

const exports = {
    updateOccContextPostAutomatedUpdate,
    processAutomatedUpdateResponse
};
export default exports;
