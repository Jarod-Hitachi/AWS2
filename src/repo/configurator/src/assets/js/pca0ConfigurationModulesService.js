// Copyright (c) 2024 Siemens

/**
 * @module js/pca0ConfigurationModulesService
*/
import addObjectUtils from 'js/addObjectUtils';
import awTableTreeSvc from 'js/splmTablePublishedTreeService';
import eventBus from 'js/eventBus';
import iconSvc from 'js/iconService';
import pca0InlineAuthoringHandler from 'js/pca0InlineAuthoringHandler';
import pca0Constants from 'js/Pca0Constants';
import _ from 'lodash';

/**
 *   Export APIs section starts here
 */

let exports = {};

/**
 * Prepare the SOA input to create a new Module
 * @param {Object} data - the ViewModel data of the Add Module Dialog
 * @param {Object} editHandler - editHandler of the Add Module Dialog
 * @param {String} loadedXrtType - type of selected rule
 * @returns {Object} createRelateAndSubmitObjects SOA input
 */
export const getModuleCreateInput = ( data, editHandler, loadedXrtType ) => {
    const extensionVMProps = null;
    const creationType = {
        props: {
            type_name: {
                dbValues: [ loadedXrtType ]
            }
        }
    };
    return addObjectUtils.getCreateInput( data, extensionVMProps, creationType, editHandler );
};

/**
 * This function adds newly created module as the first child to the selected object in the tree
 * @param {Object} soaResponse the response of createRelateAndSubmitObjects soa
 * @param {Object} parentNode under which newly created node should be added
 * @param {Object} treeDataProvider treeDataProvider of modules grid
 * @returns {Boolean} true every time
 */
export const addNewModuleToGrid = ( soaResponse, parentNode, treeDataProvider ) => {
    const { created, modelObjects } = _.get( soaResponse, 'ServiceData', {} );

    if ( created ) {
        const viewModelCollection = treeDataProvider.getViewModelCollection();
        const loadedVMOs = viewModelCollection.getLoadedViewModelObjects();

        //parent node is always populated with value as we are sending selected value as parent node.
        //it has opened object as selected value when there is no selection in PWA.
        const existingParentNodeIdx = viewModelCollection.findViewModelObjectById( parentNode.uid );
        const parentVMO = viewModelCollection.getViewModelObject( existingParentNodeIdx );

        // Expand parent node if it's collapsed
        if ( parentVMO.__expandState ) {
            eventBus.publish( `${treeDataProvider.name}.expandTreeNode`, { parentNode: parentVMO } );
        }

        // Create vmNode for the newly created module
        const createdObj = created[0];
        const modelObj = modelObjects[createdObj];
        const displayName = modelObj.props.object_name.uiValues[0];
        const childlevelIndex = parentVMO.levelNdx + 1;
        const childIdx = 0;
        const iconURL = iconSvc.getTypeIconURL( pca0Constants.CFG_OBJECT_TYPES.CONFIGURATION_MODULE );
        const vmNode = awTableTreeSvc.createViewModelTreeNode( modelObj.uid, modelObj.type, displayName, childlevelIndex, childIdx, iconURL );

        vmNode.isLeaf = true;
        vmNode.children = [];
        vmNode.parentUID = parentVMO.uid;

        // Add newly created module in the children array of parent node
        const createdModuleIdx = existingParentNodeIdx + 1;
        loadedVMOs.splice( createdModuleIdx, 0, vmNode );
        pca0InlineAuthoringHandler.addChildToParentsChildrenArray( parentVMO, vmNode, childIdx );
        loadedVMOs.splice( existingParentNodeIdx, 1, parentVMO );

        treeDataProvider.update( loadedVMOs );
        treeDataProvider.selectionModel.setSelection( vmNode );
    }
    //We are returning true always as we are showing Modules tree instead of empty work area component
    return true;
};

/**
 * This function updates parentContext details of xrtState with selected object details
 * @param {Object} xrtState xrtState of the add module
 * @param {Object} toolbarSelection selection details when user clicks on toolbar
 * @param {Object} contextMenuSelection selection details when user clicks on context menu
 * @returns {Boolean} false if parentContext is defined, true otherwise
 */
export const populateParentContext = ( xrtState, toolbarSelection, contextMenuSelection ) => {
    const wsoThreadPath = 'REF(wso_thread,Cfg0ConfigModuleThreadCreI).cfg0ParentContext';
    const newXrtState = { ...xrtState.getValue() };
    const xrtVmoProps = _.get( newXrtState.xrtVMO, 'props', null );
    const parentContext = xrtVmoProps ? xrtVmoProps[wsoThreadPath] : null;
    const selected = toolbarSelection || contextMenuSelection;
    let isInit = true;

    if ( parentContext ) {
        let selectedObjDisplayName = '';
        let selectedObjUid = selected[0].uid;
        //we don't have displayName for the selected object in case of no selection in PWA
        if ( selected[0].displayName ) {
            if ( selected[0].modelType.typeHierarchyArray.includes( pca0Constants.CFG_OBJECT_TYPES.ABS_CONFIGURATION_MODULE ) ) {
                //if PWA selection is Module, we are populating displayName and uid with
                //childContext details of selected module
                selectedObjDisplayName = selected[0].props.cfg0ChildContext.uiValue;
                selectedObjUid = selected[0].props.cfg0ChildContext.dbValue;
            } else {
                selectedObjDisplayName = selected[0].displayName;
            }
        } else {
            //if there is no displayName, we are creating it using cellHeader1 and cellHeader2
            selectedObjDisplayName = `${selected[0].cellHeader2}-${selected[0].cellHeader1}`;
        }

        //updating parentContext with selected object details
        newXrtState.xrtVMO.props[wsoThreadPath] = {
            ...parentContext,
            dbValue: selectedObjUid,
            displayValues: [ selectedObjDisplayName ],
            uiValue: selectedObjDisplayName,
            newValue: selectedObjUid,
            newDisplayValues: [ selectedObjDisplayName ],
            isEditable: false,
            editable: false,
            valueUpdated: true
        };

        xrtState.update( newXrtState );
        isInit = false;
    }

    return isInit;
};

export default exports = {
    getModuleCreateInput,
    addNewModuleToGrid,
    populateParentContext
};
