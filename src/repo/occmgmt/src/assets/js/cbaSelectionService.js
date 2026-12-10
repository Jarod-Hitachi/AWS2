// Copyright (c) 2024 Siemens

/**
 * Service defines functionality related to selection in CBA View
 * @module js/cbaSelectionService
 */
import occmgmtUtils from 'js/occmgmtUtils';

/**
 * Update selection in tree in CBA UI
 * @param { Array } elementsToSelect List of elements to select
 *  @param { object } occContext occContext of source or target to update with selection.
 */
export const updateSelectionOnContext = function( elementsToSelect, occContext ) {
    if( elementsToSelect && occContext ) {
        // Case 1 : elementsToSelect.length === 0 ==> NO Selection Case
        // Case 2 : elementsToSelect.length === 1 ==> Single Selection Case
        // Case 2 : elementsToSelect.length > 1 ==> Multiple Selection Case
        let selectionsToModify = {
            overwriteSelections:true
        };
        let selectionsToModifyMultiple;

        if( elementsToSelect.length < 2 ) {
            selectionsToModify.elementsToSelect = elementsToSelect;
        }else {
            selectionsToModify.elementsToSelect = [ elementsToSelect[0] ];

            selectionsToModifyMultiple = {
                overwriteSelections:false,
                elementsToSelect : elementsToSelect
            };
        }

        occmgmtUtils.updateValueOnCtxOrState( 'selectionsToModify', selectionsToModify, occContext );
        if( selectionsToModifyMultiple  ) {
            setTimeout( () => {
                occmgmtUtils.updateValueOnCtxOrState( 'selectionsToModify', selectionsToModifyMultiple, occContext );
            }, 500 );
        }
    }
};

/**
 * Update selection in tree in CBA UI
 * 
 * @param { Array } elementsToSelect List of elements to select
 * @param { object } subPanelContext subPanelContext of source or target to update with selection.
 * @param { string } contextName context name of source or target to update with selection.
 */
export const updateSelections = function( elementsToSelect, subPanelContext, contextName ) {
    if( subPanelContext ) {
        let occContext = contextName === 'CBASrcContext' ? subPanelContext.occContext : subPanelContext.occContext2;
        exports.updateSelectionOnContext( elementsToSelect, occContext );
    }
};

const exports = {
    updateSelectionOnContext,
    updateSelections
};

export default exports;
