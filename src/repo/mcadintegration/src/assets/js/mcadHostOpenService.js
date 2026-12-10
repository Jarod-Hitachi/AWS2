// Copyright (c) 2022 Siemens

/**
 * @module js/mcadHostOpenService
 *
 * @namespace mcadHostOpenService
 */
import hostOpenService from 'js/hosting/hostOpenService';
import mcadSelectionSvc from 'js/mcadSelectionService';
import soaSvc from 'soa/kernel/soaService';
import adapterSvc from 'js/adapterService';
import mcadTempAppSessionSvc from 'js/mcadTempAppSessionService';
import notyService from 'js/NotyModule';

// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------
// Public Functions
// -------------------------------------------------------------------------------
// -------------------------------------------------------------------------------

var exports = {};

/**
 * @memberof mcadHostOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 */
export let addComponentToAssembly = function( selectedObjects ) {
    //Filter object based on the preference value.
    var adaptedObjsPromise = adapterSvc.getAdaptedObjects( selectedObjects );

    adaptedObjsPromise.then( function( adaptedObjs ) {
        var filteredObject = mcadSelectionSvc.getSupportedObjectsInNonAceMode( adaptedObjs, [ 'WorkspaceObject' ] );

        hostOpenService.addComponentInHost( filteredObject );
    } );
};

/**
 * @memberof mcadHostOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openInHostNonAceMode = function( selectedObjects, hostType, openSupportedTypes ) {
    for( var object in selectedObjects ) {
        let isEBOMWorksetOpened = mcadSelectionSvc.isEBOMWorksetOpened ( selectedObjects[ object ]  );
        if ( isEBOMWorksetOpened )
        {
            mcadSelectionSvc.showErrorMessageForEBOMWorkset( selectedObjects[ object ], hostType  );
            return ;
        }
    }
    //Filter object based on the preference value.
    var filteredObject = mcadSelectionSvc.getSupportedObjectsInNonAceMode( selectedObjects, openSupportedTypes );
    hostOpenService.openInHost( filteredObject );
};

/**
 * @memberof mcadHostOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openInHostAceMode = function( selectedObjects,hostType, openSupportedTypes, topElement ) {
    //Is selected object list contains supported dataset type.
    var supportedDatasetSelectionList = mcadSelectionSvc.getsupportedDatasetSelectionList( selectedObjects, openSupportedTypes );
    if( supportedDatasetSelectionList !== null ) {
        //If dataset is selected in the ACE mode. Then pass dataset info to host.
        //Here we are not passing Product context information.
        hostOpenService.openInHost( supportedDatasetSelectionList );
    } else {

        if ( topElement )
        {
            let isEBOMWorksetOpened = mcadSelectionSvc.isEBOMWorksetOpened ( topElement );
            if ( isEBOMWorksetOpened )
            {
                mcadSelectionSvc.showErrorMessageForEBOMWorkset( topElement , hostType );
                return ;
            }
        }

        var selectedOccurrenceElements = [];
        var selectedObjs = [];

        //Get the Product Context info in ACE mode.
        var productContextInfo = mcadSelectionSvc.getProductcontextInfoInAceMode();

        //Get Supported Objects for ACE mode.
        selectedObjs = mcadSelectionSvc.getSupportedObjectsInAceMode( selectedObjects, openSupportedTypes );

        //Get Runtime occurancances for Assembly in ACE mode.
        selectedOccurrenceElements = mcadSelectionSvc.getAwb0OccuranceObjectsInAceMode( selectedObjects );
        if( null !== selectedObjs && selectedObjs.length > 0 ) {
            if( productContextInfo !== null && selectedOccurrenceElements !== null ) {
                var isSmartDiscoveryFilters = mcadSelectionSvc.isSmartDiscoveryFiltersApplied();
                var isTempAppSessionConfigured = mcadSelectionSvc.isObjectTypeEnabledForOpen(openSupportedTypes, 'Fnd0TempAppSession');
                var isAppSessionType = mcadSelectionSvc.isAppSessionType();

                if ( selectedOccurrenceElements.length === 0 && !isAppSessionType && isSmartDiscoveryFilters && isTempAppSessionConfigured ) {
                    mcadTempAppSessionSvc.openTempAppSessionInHostedMCADAppInAceMode ( selectedObjects, openSupportedTypes );
                    return ;
                }

                if( isAppSessionType ){
                    var isDirtySession = mcadSelectionSvc.isWorkingContextHasPendingChanges();
                    if ( isDirtySession ) {
                        var isWriteAccessForSession = mcadSelectionSvc.isWorkingContextHasWriteAccess();
                        var buttonArray = [{
                            addClass: 'btn btn-notlfy',
                            text: "Cancel",
                            onClick: function ($noty) {
                                $noty.close();
                                
                            }
                        }, {
                            addClass: 'btn btn-notify',
                            text: "Open as Saved",
                            onClick: function ($noty) {
                                $noty.close();
                                var input = {
                                    selections: [ {
                                        contextProduct: productContextInfo,
                                        listOfSelectedOccurrences: selectedOccurrenceElements
                                    } ]
                                };
                
                                soaSvc.post( 'Internal-ActiveWorkspaceBom-2015-10-OccurrenceManagement', 'saveSelections', input )
                                    .then( function() {
                                        hostOpenService.openInHost( selectedObjs );
                                    } );
                            }
                        }];
                        if (isWriteAccessForSession)
                        {
                            var saveAndOpenButton = {
                                addClass: 'btn btn-notlfy',
                                text: "Save and Open",
                                onClick: function ($noty) {
                                    $noty.close();
                                    var workingCntx = mcadSelectionSvc.getWorkingContext();
                                    var inputData = {
                                        input: [ {
                                            productInfo: productContextInfo,
                                            workingContext: workingCntx,
                                            saveResult: true,
                                            operation: "Save"
                                        } ]
                                    };

                                    soaSvc.post( 'Internal-ActiveWorkspaceBom-2020-05-OccurrenceManagement', 'updateWorkingContext', inputData )
                                        .then( function() {

                                        var input = {
                                            selections: [ {
                                                contextProduct: productContextInfo,
                                                listOfSelectedOccurrences: selectedOccurrenceElements
                                            } ]
                                        };
                        
                                        soaSvc.post( 'Internal-ActiveWorkspaceBom-2015-10-OccurrenceManagement', 'saveSelections', input )
                                            .then( function() {
                                                hostOpenService.openInHost( selectedObjs ); 
                                            } );
                                        });
                                }
                            };
                            buttonArray.push(saveAndOpenButton);
                        }
                        var sessionDisplayName = mcadSelectionSvc.getSessionDisplayName();
                        var dirtySessionWarnMsg = "\"{0}\" has unsaved changes.";
                        var msg = dirtySessionWarnMsg.replace( '{0}', sessionDisplayName );

                        notyService.showWarning( msg, buttonArray );
                        return ;
                    }  
                }
                var input = {
                    selections: [ {
                        contextProduct: productContextInfo,
                        listOfSelectedOccurrences: selectedOccurrenceElements
                    } ]
                };

                soaSvc.post( 'Internal-ActiveWorkspaceBom-2015-10-OccurrenceManagement', 'saveSelections', input )
                    .then(
                        function() {
                            hostOpenService.openInHost( selectedObjs );
                        } );
            } else {
                hostOpenService.openInHost( selectedObjs );
            }
        }
    }
};

export default exports = {
    addComponentToAssembly,
    openInHostNonAceMode,
    openInHostAceMode
};
