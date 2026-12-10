// Copyright (c) 2024 Siemens

/**
 * aceEditHandlerExtService
 *
 *  Registration and extension service for ACE applications to use custom EditHandler
 *  @module js/aceEditHandlerExtService
 *
 */
import AceTreeTableDefaultEditHandler from 'js/aceTreeTableDefaultEditHandler';
import editHandlerService from 'js/editHandlerService';
import dataSourceService from 'js/dataSourceService';
import _ from 'lodash';

var exports = {};

var editHandlers = {};

/**
 * set active EditHandler
 */
export let setEditHandler = function( editHandler, editContext ) {
    editHandlerService.setEditHandler( editHandler, editContext );
    editHandlerService.setActiveEditHandlerContext( editContext );
};

/**
 * register the EditHandler with ACE
 */
export let registerEditHandler = ( handler, viewContext ) => {
    if( _.isUndefined( editHandlers[ viewContext ] ) ) {
        editHandlers[ viewContext ] = handler;
    }
};

/**
 * unregister editHandlers based on viewContext
 */
export let unregisterEditHandler = ( viewContext, editContext ) => {
    editHandlerService.removeEditHandler( editContext );
    delete editHandlers[ viewContext ];
    //set Default to ACE handler
    setEditHandler( editHandlers.ACE, editContext );
};

/**
 * getEditHandler from viewContext
 * This function will return the registered EditHandler based on the viewContext
 * Assumption is that the EditHandler is registered
 * If not found this function will return undefined
 */
export let getEditHandlerFromViewContext = ( viewContext ) => {
    return editHandlers[ viewContext ];
};

/**
 * register the AceTreeTableDefaultEditHandler which is default for ACE
 */
export let registerDefaultTreeTableEditHandler = function( dataProvider, occContext, editContext ) {
    let dataSource = dataSourceService.createNewDataSource( { dataProvider: dataProvider } );
    setEditHandler( new AceTreeTableDefaultEditHandler( editContext, dataSource, dataProvider.editSupportParamKeys, occContext ) );
};

export default exports = {
    getEditHandlerFromViewContext,
    setEditHandler,
    registerEditHandler,
    registerDefaultTreeTableEditHandler,
    unregisterEditHandler
};
