// Copyright (c) 2023 Siemens

/**
 * @module js/mcadStandaloneOpenService
 *
 * @namespace mcadStandaloneOpenService
 */
import mcadSelectionSvc from 'js/mcadSelectionService';
import appCtxSvc from 'js/appCtxService';
import soaSvc from 'soa/kernel/soaService';
import browserUtils from 'js/browserUtils';
import AwHttpService from 'js/awHttpService';
import mcadTempAppSessionSvc from 'js/mcadTempAppSessionService';
import notyService from 'js/NotyModule';

var exports = {};

/**
 * @memberof mcadStandaloneOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {String} hostType - Type of host we are opening into.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openInStandaloneMCADAppInNonAceMode = function( selectedObjects, hostType, openSupportedTypes ) {
    for( var object in selectedObjects ) {
        let isEBOMWorksetOpened = mcadSelectionSvc.isEBOMWorksetOpened( selectedObjects[ object ]  );
        if ( isEBOMWorksetOpened ) {
            mcadSelectionSvc.showErrorMessageForEBOMWorkset( selectedObjects[ object ], hostType );
            return;
        }
    }

    //Filter object based on the preference value.
    var filteredObject = mcadSelectionSvc.getSupportedObjectsInNonAceMode( selectedObjects, openSupportedTypes );

    //Create the xml content.
    var xmlContent = exports.createXMLDocument( filteredObject, hostType );
    //Post Launcher request in Hidden Form
    exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
};

/**
 * @memberof mcadStandaloneOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {String} hostType - Type of host we are opening into.
 * @param {StringArray} openSupportedTypes - Collection of supported {IModelObject} types to consider.
 */
export let openInStandaloneMCADAppInAceMode = function( selectedObjects, hostType, openSupportedTypes, topElement ) {
    //Is selected object list contains supported dataset type.
    var supportedDatasetSelectionList = mcadSelectionSvc.getsupportedDatasetSelectionList( selectedObjects, openSupportedTypes );
    if( supportedDatasetSelectionList !== null ) {
        //If dataset is selected in the ACE mode. Then pass dataset info to host.
        //Here we are not passing Product context information.
        var xmlContent = exports.createXMLDocument( supportedDatasetSelectionList, hostType );
        //Post Launcher request in Hidden Form
        exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
    } else {
        if ( topElement ) {
            let isEBOMWorksetOpened = mcadSelectionSvc.isEBOMWorksetOpened( topElement );
            if ( isEBOMWorksetOpened ) {
                mcadSelectionSvc.showErrorMessageForEBOMWorkset( topElement, hostType );
                return;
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
                var isTempAppSessionConfigured = mcadSelectionSvc.isObjectTypeEnabledForOpen( openSupportedTypes, 'Fnd0TempAppSession' );
                var isAppSessionType = mcadSelectionSvc.isAppSessionType();

                if ( selectedOccurrenceElements.length === 0 && !isAppSessionType && isSmartDiscoveryFilters && isTempAppSessionConfigured ) {
                    mcadTempAppSessionSvc.openTempAppSessionInStandaloneMCADAppInAceMode( selectedObjects, hostType, openSupportedTypes );
                    return;
                }

                if( isAppSessionType ) {
                    var isDirtySession = mcadSelectionSvc.isWorkingContextHasPendingChanges();
                    if ( isDirtySession ) {
                        var isWriteAccessForSession = mcadSelectionSvc.isWorkingContextHasWriteAccess();
                        var buttonArray = [ {
                            addClass: 'btn btn-notlfy',
                            text: 'Cancel',
                            onClick: function( $noty ) {
                                $noty.close();
                            }
                        }, {
                            addClass: 'btn btn-notify',
                            text: 'Open as Saved',
                            onClick: function( $noty ) {
                                $noty.close();
                                var input = {
                                    selections: [ {
                                        contextProduct: productContextInfo,
                                        listOfSelectedOccurrences: selectedOccurrenceElements
                                    } ]
                                };

                                soaSvc.post( 'Internal-ActiveWorkspaceBom-2015-10-OccurrenceManagement', 'saveSelections', input )
                                    .then( function() {
                                        var xmlContent = exports.createXMLDocument( selectedObjs, hostType );
                                        //Post Launcher request in Hidden Form
                                        exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
                                    } );
                            }
                        } ];
                        if ( isWriteAccessForSession ) {
                            var saveAndOpenButton = {
                                addClass: 'btn btn-notlfy',
                                text: 'Save and Open',
                                onClick: function( $noty ) {
                                    $noty.close();
                                    var workingCntx = mcadSelectionSvc.getWorkingContext();
                                    var inputData = {
                                        input: [ {
                                            productInfo: productContextInfo,
                                            workingContext: workingCntx,
                                            saveResult: true,
                                            operation: 'Save'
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
                                                    var xmlContent = exports.createXMLDocument( selectedObjs, hostType );
                                                    //Post Launcher request in Hidden Form
                                                    exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
                                                } );
                                        } );
                                }
                            };
                            buttonArray.push( saveAndOpenButton );
                        }
                        var sessionDisplayName = mcadSelectionSvc.getSessionDisplayName();
                        var dirtySessionWarnMsg = '"{0}" has unsaved changes.';
                        var msg = dirtySessionWarnMsg.replace( '{0}', sessionDisplayName );

                        notyService.showWarning( msg, buttonArray );
                        return;
                    }
                }

                var input = {
                    selections: [ {
                        contextProduct: productContextInfo,
                        listOfSelectedOccurrences: selectedOccurrenceElements
                    } ]
                };

                soaSvc.post( 'Internal-ActiveWorkspaceBom-2015-10-OccurrenceManagement', 'saveSelections', input )
                    .then( function() {
                        var xmlContent = exports.createXMLDocument( selectedObjs, hostType );
                        //Post Launcher request in Hidden Form
                        exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
                    } );
            } else {
                var xmlContent = exports.createXMLDocument( selectedObjs, hostType );
                //Post Launcher request in Hidden Form
                exports.postLauncherRequestWithHiddenFields( hostType, xmlContent );
            }
        }
    }
};

/**
 * @memberof mcadStandaloneOpenService
 *
 * @param {IModelObjectArray} selectedObjects - Collection of {IModelObject} to consider.
 * @param {String} hostType - Type of host we are opening into.
 *
 * @return {String} Content of the XML document.
 */
export let createXMLDocument = function( selectedObjects, hostType ) {
    var xmlDocumentContent = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xmlDocumentContent = xmlDocumentContent.concat( '<!--\n' );
    xmlDocumentContent = xmlDocumentContent.concat( 'This is an Active Workspace CAD integration launch file.\n' );
    xmlDocumentContent = xmlDocumentContent.concat( 'It is intended to be opened by a Teamcenter CAD integration which has been\n' );
    xmlDocumentContent = xmlDocumentContent.concat( 'installed and has registered to handle the corresponding MIME type.\n' );
    xmlDocumentContent = xmlDocumentContent.concat( ' -->\n' );
    xmlDocumentContent = xmlDocumentContent.concat( '<AWCADXML version="1.1">\n' );
    xmlDocumentContent = xmlDocumentContent.concat( '<Integration_MIME_Type>' );
    xmlDocumentContent = xmlDocumentContent.concat( 'application/' + hostType.toLowerCase() + 'tcxml' );
    xmlDocumentContent = xmlDocumentContent.concat( '</Integration_MIME_Type>\n' );
    xmlDocumentContent = xmlDocumentContent.concat( '<HostPath>' );
    xmlDocumentContent = xmlDocumentContent.concat( appCtxSvc.ctx.tcSessionData.server );
    xmlDocumentContent = xmlDocumentContent.concat( '</HostPath>\n' );
    xmlDocumentContent = xmlDocumentContent.concat( '<Server_Version>' );
    xmlDocumentContent = xmlDocumentContent.concat( appCtxSvc.ctx.tcSessionData.TCServerVersion );
    xmlDocumentContent = xmlDocumentContent.concat( '</Server_Version>\n' );
    xmlDocumentContent = xmlDocumentContent.concat( '<Protocol>' );
    xmlDocumentContent = xmlDocumentContent.concat( appCtxSvc.ctx.tcSessionData.protocol );
    xmlDocumentContent = xmlDocumentContent.concat( '</Protocol>\n' );

    for( var object in selectedObjects ) {
        xmlDocumentContent = xmlDocumentContent.concat( '<SelectedObject type="' );
        xmlDocumentContent = xmlDocumentContent.concat( selectedObjects[ object ].type );
        xmlDocumentContent = xmlDocumentContent.concat( '" uid="' );
        xmlDocumentContent = xmlDocumentContent.concat( selectedObjects[ object ].uid );
        xmlDocumentContent = xmlDocumentContent.concat( '">' );

        //If dataset object is selected then we need add it's context object e.g. ItemRevision.
        var contextObject = mcadSelectionSvc.getCtxObj( selectedObjects[ object ] );
        if( contextObject ) {
            xmlDocumentContent = xmlDocumentContent.concat( '\n' );
            xmlDocumentContent = xmlDocumentContent.concat( '\t<ContextObject type="' );
            xmlDocumentContent = xmlDocumentContent.concat( contextObject.type );
            xmlDocumentContent = xmlDocumentContent.concat( '" uid="' );
            xmlDocumentContent = xmlDocumentContent.concat( contextObject.uid );
            xmlDocumentContent = xmlDocumentContent.concat( '"></ContextObject>\n' );
        }
        xmlDocumentContent = xmlDocumentContent.concat( '</SelectedObject>\n' );
    }

    xmlDocumentContent = xmlDocumentContent.concat( '</AWCADXML>\n' );

    return xmlDocumentContent;
};

/**
 * @memberof mcadStandaloneOpenService
 *
 * @param {String} hostType - Type of host we are opening into.
 * @param {String} xmlContent - Content of the XML document.
 */
export let postLauncherRequestWithHiddenFields = function( hostType, xmlContent ) {
    var baseURL = browserUtils.getBaseURL();
    var uri = baseURL + 'launcher/openinmcad';

    var mimeTypeValue = 'application/' + hostType.toLowerCase() + 'tcxml';
    var xmlDocValue = xmlContent;

    var $http = AwHttpService.instance;
    var payload = {
        mimeType : mimeTypeValue,
        XmlDoc :  xmlDocValue
    };

    $http( {
        method: 'POST',
        url: uri,
        data: payload,
        responseType: 'blob',
        headers: { 'Content-Type': 'application/json'
        }
    } ).then( function( response ) {
        var blob = response.data;
        var fileName = 'openinmcad' +  '.' + hostType.toLowerCase() + 'tcxml';
        startBlobDownload( blob, fileName );
    } );
};

/**
 * @memberof mcadStandaloneOpenService
 *
 * @param {String} dataBlob - Content of the XML document.
 * @param {String} suggestedFileName - File Name.
 */
export let startBlobDownload = function( dataBlob, suggestedFileName ) {
    if ( window.navigator && window.navigator.msSaveOrOpenBlob ) {
        // for IE
        window.navigator.msSaveOrOpenBlob( dataBlob, suggestedFileName );
    } else {
        // for Non-IE (chrome, firefox etc.)
        var urlObject = URL.createObjectURL( dataBlob );

        var downloadLink = document.createElement( 'a' );
        downloadLink.style = 'display: none';
        downloadLink.setAttribute( 'href', urlObject );
        downloadLink.setAttribute( 'download', suggestedFileName );
        document.body.appendChild( downloadLink );
        downloadLink.click();

        // cleanup
        downloadLink.remove();
        URL.revokeObjectURL( urlObject );
    }
};

export default exports = {
    openInStandaloneMCADAppInNonAceMode,
    openInStandaloneMCADAppInAceMode,
    createXMLDocument,
    postLauncherRequestWithHiddenFields
};
