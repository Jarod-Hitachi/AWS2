import editHandlerService from 'js/editHandlerService';

export const destroy = ( type, editHandlerContext ) => {
    removeInfoEditHandler( type, editHandlerContext );
};

export const startEdit = ( editHandler, editHandlerContext = 'INFO_PANEL_CONTEXT' ) => {
    if( editHandler ) {
        editHandlerService.setEditHandler( editHandler, editHandlerContext );
        if( !editHandlerService.editInProgress().editInProgress ) {
            editHandlerService.setActiveEditHandlerContext( editHandlerContext );
        }
        editHandler.startEdit();
    }
};



const removeInfoEditHandler = function( type, editHandlerContext ) {
    if( editHandlerContext[ type ] ) {
        var editHandler = editHandlerService.getEditHandler( editHandlerContext[ type ] );
        if( editHandler ) {
            editHandler.leaveConfirmation().then( function() {
                editHandlerService.removeEditHandler( editHandlerContext[ type ] );
            } );
        }
    }
};

// === Patched saveEdit and cancelEdit with logs ===

import eventBus from 'js/eventBus';

export const cancelEdit = (editHandler, editHandlerContext) => {
    try {
        console.log("cancelEdit called for context:", editHandlerContext);

        if (editHandler) {
            console.log("cancelEdit: cancelEdits() invoked");
            editHandler.cancelEdits(); // synchronous cleanup
            editHandlerService.removeEditHandler(editHandlerContext);
            console.log("cancelEdit: editHandler removed");

            // ✅ mimic manual close
            eventBus.publish("awPanel.close", { source: "toolAndInfoPanel" });
            console.log("cancelEdit: eventBus 'awPanel.close' published");
        }
    } catch (err) {
        console.warn("cancelEdit failed", err);
    }
};

export const saveEdit = ( editHandler, editHandlerContext ) => {
    if( editHandler ) {
        console.log("saveEdit: saveEdits() invoked");
        editHandler.saveEdits().then( () => {
            console.log("saveEdit: saveEdits() resolved, cleaning up");
            editHandlerService.removeEditHandler( editHandlerContext );
            
            // 🔥 Mimic pressing the close button
            eventBus.publish("awPanel.close", {
                source: "toolAndInfoPanel"
            });
        });
    }
};