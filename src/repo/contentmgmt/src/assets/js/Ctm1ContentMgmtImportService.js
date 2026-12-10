// Copyright (c) 2022 Siemens

/**
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/Ctm1ContentMgmtImportService
 */
import cdm from 'soa/kernel/clientDataModel';
import dmSvc from 'soa/dataManagementService';
import pasteSvc from 'js/pasteService';
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import localeSvc from 'js/localeService';
import _ from 'lodash';

var exports = {};

var fmsTicketIndex = 0;
var _filesToBeRelated;
var _languagesSelected = 0;
var _className = '';

// Model Property service

var _localizedText = {};

export let getTypeFilters = function( array ) {
    var rString = '';

    // Find all checked or unchecked rows in list and append them to one string
    for( var i = 0; i < array.length; ++i ) {
        rString += '.';
        rString += array[ i ];
        rString += ', ';
    }

    // remove extra comma and space characters
    if( rString.length > 1 ) {
        rString = rString.substring( 0, rString.length - 2 );
    }

    return rString;
};

export let getAndUpdateFmsTicketIndex = function( ) {
    return ++fmsTicketIndex;
};

export let setImportGraphicOption = function ( ) {
    return { importGraphicType: "importGraphicOption" };
};

export let setImpactPreview = function ( ) {
    return { importGraphicType: "importImpactPreview" };
};

var getCheckedArray = function( list, checked = 'TRUE' ) {
    var array = [];

    // Find all checked or unchecked rows in list
    for( var i = 0; i < list.length; ++i ) {
        var dbVal = 'FALSE';
        if( list[ i ].dbValue === true ) {
            dbVal = 'TRUE';
        }

        var dispVal = list[ i ].displayValues[ 0 ].toUpperCase();
        if( dbVal === checked || dispVal === checked ) {
            array.push( list[ i ] );
        }
    }

    return array;
};

export let getImportGraphicOptionInputs = function( data ) {
    var languageArray = getCheckedArray( data.languagesList );
    var usageArray = getCheckedArray( data.graphicUsagesList );

    var languages = '';
    for( let i = 0; i < languageArray.length; ++i ) {
        let value = languageArray[ i ].propertyName;
        languages += value + ';';
    }

    var usages = '';
    for( let i = 0; i < usageArray.length; ++i ) {
        let value = usageArray[ i ].internalValue;
        usages += value + ' ';
    }

    // remove extra character
    if( languages.length > 0 ) {
        _languagesSelected = data.lanArray.length;
        languages = languages.substring( 0, languages.length - 1 );
    }

    // remove extra character
    if( usages.length > 0 ) {
        usages = usages.substring( 0, usages.length - 1 );
    }

    if( data.graphicUsageCheckbox.dbValue === true ) {
        usages = 'GAM';
    }

    var overwriteMode = data.overwriteMode.dbValue;
    if( overwriteMode === 'overwrite' ) {
        overwriteMode = data.overwriteOptions.dbValue;
    }

    var inputs = [];

    var input = {
        clientId: 'IMPORT_GRAPHIC_OPTION',
        graphicAttrMapping: data.graphicAttributeMapping.uiValue,
        graphicUsages: usages,
        graphicClassName: data.graphicClassname.dbValue,
        language: languages,
        nameAndSize: [],
        overwriteMode: overwriteMode
    };

    for( var i = 0; i < data.files.length; ++i ) {
        var nameAndSize = {
            name: data.fileNames[ i ],
            size: data.files[ i ].file.size.toString(),
            transientFileWriteTicket: data.fmsTickets[ i ].ticket
        };

        input.nameAndSize.push( nameAndSize );
    }

    inputs.push( input );

    return inputs;
};

export let getImpactReportInputs = function( data ) {
    var languageArray = getCheckedArray( data.languagesList );
    var usageArray = getCheckedArray( data.graphicUsagesList );

    var languages = '';
    for( let i = 0; i < languageArray.length; ++i ) {
        let value = languageArray[ i ].propertyName;
        languages += value + ';';
    }

    var usages = '';
    for( let i = 0; i < usageArray.length; ++i ) {
        let value = usageArray[ i ].internalValue;
        usages += value + ' ';
    }

    // remove extra character
    if( languages.length > 0 ) {
        _languagesSelected = data.lanArray.length;
        languages = languages.substring( 0, languages.length - 1 );
    }

    // remove extra character
    if( usages.length > 0 ) {
        usages = usages.substring( 0, usages.length - 1 );
    }

    if( data.graphicUsageCheckbox.dbValue === true ) {
        usages = 'GAM';
    }

    var overwriteMode = data.overwriteMode.dbValue;
    if( overwriteMode === 'overwrite' ) {
        overwriteMode = data.overwriteOptions.dbValue;
    }

    var inputs = [];

    var input = {
        clientId: 'IMPACT_ANALYSIS_GRAPHIC',
        fileInfoObjects: [],
        keyValueArgs: {
            Import_object_type: "Graphic",
            Graphic_attr_mapping: data.graphicAttributeMapping.uiValue,
            Graphic_classname: data.graphicClassname.dbValue,
            Graphic_mode: "Graphic Name",
            Graphic_overwrite_mode: overwriteMode,
            Graphic_usages: usages,
            Language_code: languages,
            Find_by_XML_number: "",
            Topic_overwrite_existing: "",
            Find_by_content: ""
        }
    };

    for( var i = 0; i < data.files.length; ++i ) {
        var FileInfo = {
            fileName: data.fileNames[ i ],
            transientFileTicket: data.fmsTickets[ i ].ticket
        };

        input.fileInfoObjects.push( FileInfo );
    }

    inputs.push( input );

    return inputs;
};

export let getImportInputs = function( data, importType ) {
    var input = [];
    for( var i = 0; i < data.files.length; ++i ) {
        var inp = {
            clientId: 'BulkImportOperation',
            transientFileReadTicket: data.fmsTickets[ i ].ticket,
            keyValueArgs: {
                type: importType
            },
            businessObject: {
                uid: 'AAAAAAAAAAAAAA'
            }
        };
        input.push( inp );
    }
    return input;
};

export let getImportTranslationInputs = function( data ) {
    if( data.fmsTickets.length > 0 ) {
        return data.fmsTickets[ 0 ].ticket;
    }
};

export let getImportTopicInputs = function( data ) {
    var inputs = [];

    for( var i = 0; i < data.files.length; ++i ) {
        var input = {
            clientId: 'IMPORT_TOPIC',
            keyValueArgs: {
                Type: 'Import',
                Overwrite_existing: data.overwriteExistingCheckbox.dbValue.toString(),
                Find_by_content: data.findByContentCheckbox.dbValue.toString(),
                Find_by_XML_number: data.findByXMLNumberCheckbox.dbValue.toString(),
                Graphic_attr_mapping: data.graphicAttributeMapping.uiValue,
                Graphic_mode: data.graphicMode.dbValue
            },
            transientFileWriteTicket: data.fmsTickets[ i ].ticket
        };

        inputs.push( input );
    }

    return inputs;
};

export let getImportDitaMapInputs = function( data ) {
    var inputs = [];

    for( var i = 0; i < data.files.length; ++i ) {
        var input = {
            clientId: 'IMPORT_TOPIC',
            keyValueArgs: {
                Type: 'ImportDitaMap',
                Orig_file_name: data.filenameBox.uiValue,
                Overwrite_existing: data.overwriteExistingCheckbox.dbValue.toString(),
                Find_by_content: data.findByContentCheckbox.dbValue.toString(),
                Find_by_XML_number: data.findByXMLNumberCheckbox.dbValue.toString(),
                Graphic_attr_mapping: data.graphicAttributeMapping.uiValue,
                Graphic_mode: data.graphicMode.dbValue
            },
            transientFileWriteTicket: data.fmsTickets[ i ].ticket
        };

        inputs.push( input );
    }

    return inputs;
};

export let setGraphicUsagesFromMapping = function( data ) {
    var fileResponseInfo = exports.handleFileChangeResponse( data );

    if( appCtxService.ctx.preferences.ctm0GraphicUsagePref && fileResponseInfo.files.length > 0 ) {
        for( let z = 0; z < data.graphicUsagesList.length; ++z ) {
            data.graphicUsagesList[ z ].dbValue = false;
            data.graphicUsagesList[ z ].dbValues = 'FALSE';
        }

        for( let x = 0; x < appCtxService.ctx.preferences.ctm0GraphicUsagePref.length; ++x ) {
            var row = appCtxService.ctx.preferences.ctm0GraphicUsagePref[ x ];
            var usage = row.substring( 0, row.indexOf( '=' ) );
            var fileExts = row.substring( row.indexOf( '=' ) + 1 );

            var sArray = fileExts.split( ';' );
            for( let i = 0; i < sArray.length; ++i ) {
                var ext = sArray[ i ].substring( 1 );

                for( let f = 0; f < fileResponseInfo.files.length; ++f ) {
                    if( fileResponseInfo.fileNames[ f ].indexOf( ext ) > 0 ) {
                        for( let z = 0; z < data.graphicUsagesList.length; ++z ) {
                            if( data.graphicUsagesList[ z ].internalValue.toUpperCase() === usage.toUpperCase() ) {
                                data.graphicUsagesList[ z ].dbValue = true;
                                data.graphicUsagesList[ z ].dbValues = 'TRUE';
                            }
                        }
                    }
                }
            }
        }
    }

    var Arrays = exports.checkLanguageAndUsageArrays( data );
    return { files: fileResponseInfo.files, fileNames: fileResponseInfo.fileNames, lanArray: Arrays.lanArray, useArray: Arrays.useArray };
};


export let checkLanguageAndUsageArrays = function( data ) {
    data.graphicUsagesList = exports.compareListValues( data.graphicUsagesList, data.selectedUseArray );
    data.languagesList = exports.compareListValues( data.languagesList, data.selectedLanArray );
    var usageArray = getCheckedArray( data.graphicUsagesList );
    var languageArray = getCheckedArray( data.languagesList );

    return { useArray: usageArray, lanArray: languageArray };
};

export let compareListValues = function( mainList, subList ) {
    for( let i = 0; i < mainList.length; ++i ) {
        //if sublist is empty all mainList values must be false
        if( subList.dbValue.length === 0 ) {
            mainList[i].dbValue = false;
        } else {
            let notFound = true;
            for( let j = 0; j < subList.dbValue.length; ++j ) {
                //Update mainList value with subList, else conditions is for removal
                if( subList.dbValue[j] === mainList[i].propertyName ) {
                    mainList[i].dbValue = true;
                    notFound = false;
                    break;
                }
            }
            if( notFound ) {
                mainList[i].dbValue = false;
            }
        }
    }
    return mainList;
};

export let updatePropertyValArr = ( labelToUpdate, { dbValue } ) => {
    return { ...labelToUpdate, dbValue, uiValue: dbValue.join( ', ' ) };
};

export let handleFileChangeResponse = function( data ) {
    return { files: data.eventData.formData, fileNames: data.eventData.fileName };
};

export let updateDitaMapFilename = function( data ) {
    var separator = '$';
    var fileResponseInfo = exports.handleFileChangeResponse( data );
    if( appCtxService.ctx.preferences.ctm0FileNameSeparator ) {
        separator = appCtxService.ctx.preferences.ctm0FileNameSeparator[ 0 ];
    }
    var ditaMapFilename = '';
    if( fileResponseInfo.fileNames && fileResponseInfo.fileNames.length > 0 ) {
        if( fileResponseInfo.fileNames.indexOf( separator ) === -1 ) {
            ditaMapFilename += 'A';
            ditaMapFilename += separator;
        }
        var tmp = fileResponseInfo.fileNames[0].substring( 0, fileResponseInfo.fileNames[0].lastIndexOf( '.' ) );
        if( tmp.indexOf( '_' ) > 0 ) {
            tmp = tmp.substring( 0, tmp.indexOf( '_' ) );
        }
        ditaMapFilename += tmp;
        ditaMapFilename += '.ditamap';
        data.filenameBox.uiValue = ditaMapFilename;
        data.filenameBox.dbValue = ditaMapFilename;
    }
    var newNameBox = data.filenameBox;
    newNameBox.uiValue = ditaMapFilename;
    newNameBox.dbValue = ditaMapFilename;

    return { filenameBox: newNameBox, files: fileResponseInfo.files, fileNames: fileResponseInfo.fileNames };
};

export let previewFileTypeSelection = function( isPreviewReportImport, translations ) {
    if( isPreviewReportImport ) {
        let iframe = window.document.getElementById( 'aw-html-viewer' ).querySelector( 'iframe' );
        let iframeDoc;
        let newMapping;
        if( iframe ) {
            if( iframe.contentDocument ) {
                iframeDoc = iframe.contentDocument;
            } else if( iframe.contentWindow ) {
                iframeDoc = iframe.contentWindow.document;
            }
            let elementSelector = iframeDoc.querySelectorAll( 'tr' );
            for( let i = 0; i < elementSelector.length; i++ ) {
                if( elementSelector[i].innerText.startsWith( 'Content Type:' ) )  {
                    newMapping = elementSelector[i].querySelectorAll( 'td' )[1].innerText;
                    break;
                }
            }
        }
        let newUIValue = newMapping;
        //Get Translation File Names for UI for DITA Map
        if( newMapping === 'DitaMap' ) {
            newUIValue = translations.i18n.importDitaMap;
        }
        return { dbValue: newMapping, uiValue: newUIValue };
    }
};

export let prePopulateImportContentPanel = function( isPreviewReportImport, data ) {
    if( isPreviewReportImport ) {
        let iframe = window.document.getElementById( 'aw-html-viewer' ).querySelector( 'iframe' );
        let iframeDoc;
        let newMapping;
        if( iframe ) {
            if( iframe.contentDocument ) {
                iframeDoc = iframe.contentDocument;
            } else if( iframe.contentWindow ) {
                iframeDoc = iframe.contentWindow.document;
            }
            let elementSelector = iframeDoc.querySelectorAll( 'tr' );
            for( let i = 0; i < elementSelector.length; i++ ) {
                if( elementSelector[i].innerText.startsWith( 'Content Type:' ) )  {
                    newMapping = elementSelector[i].querySelectorAll( 'td' )[1].innerText;
                    break;
                }
            }
            //If Graphic File Get all Relevant Graphic Properties
            if( newMapping === 'Graphic' ) {
                let prePopulationData = {
                    filesList: '',
                    graphicMode: '',
                    overwriteMode: '',
                    graphicAttributeMapping: '',
                    graphicClassName: ''
                };
                prePopulationData.filesList = populateHTMLViewerArray( elementSelector, 'Files:', ', ' );
                prePopulationData.languagesList = populateHTMLViewerArray( elementSelector, 'Languages:', ', ' );
                prePopulationData.graphicsList = populateHTMLViewerArray( elementSelector, 'Usages:', ', ' );
                prePopulationData.graphicMode = populateHTMLViewerValue( elementSelector, 'Graphic Mode:' );
                prePopulationData.overwriteMode = 'overwrite';
                data.overwriteMode.dbValue = prePopulationData.graphicMode;
                let isOverride = false;
                if( prePopulationData.graphicMode === 'overwrite' || prePopulationData.graphicMode === 'merge' || prePopulationData.graphicMode === 'keep' ) {
                    prePopulationData.overwriteMode = prePopulationData.graphicMode;
                    isOverride = true;
                }
                prePopulationData.graphicAttributeMapping = populateHTMLViewerValue( elementSelector, 'Graphic Attribute Mapping:' );
                for( let i = 0; i < data.data.graphicAttributeMappingList.length; ++i ) {
                    if( data.data.graphicAttributeMappingList[i].propDisplayValue === prePopulationData.graphicAttributeMapping ) {
                        data.graphicAttributeMapping.uiValue = prePopulationData.graphicAttributeMapping;
                        data.graphicAttributeMapping.dbValue = data.data.graphicAttributeMappingList[i].propInternalValue;
                        break;
                    }
                }
                data.graphicUsagesList = exports.comparePrePopulatedList( data.graphicUsagesList, prePopulationData.graphicsList );
                data.languagesList = exports.comparePrePopulatedList( data.languagesList, prePopulationData.languagesList );
                data.useArrayList.dbValue = populateArrayList( data.graphicUsagesList );
                data.useArrayList.uiValue = data.useArrayList.dbValue;
                data.useArrayList.displayValues = data.useArrayList.dbValue;
                data.lanArrayList.dbValue = populateArrayList( data.languagesList );
                data.lanArrayList.uiValue = data.lanArrayList.dbValue;
                data.lanArrayList.displayValues = data.lanArrayList.dbValue;
                var usageArray = getCheckedArray( data.graphicUsagesList );
                var languageArray = getCheckedArray( data.languagesList );
                let usageValues = populateListValues( usageArray );
                let languageValues = populateListValues( languageArray );
                data.selectedLanArray.uiValue = languageValues.uiString;
                data.selectedLanArray.dbValue = languageValues.newArray;
                data.selectedUseArray.uiValue = usageValues.uiString;
                data.selectedUseArray.dbValue = usageValues.newArray;
                if( prePopulationData.filesList.isArray ) {
                    let fileList = populateListValues( prePopulationData.filesList );
                    data.i18n.filePreviewNotificationList = data.i18n.filePreviewNotificationList.replace( '{0}', fileList );
                } else {
                    data.i18n.filePreviewNotificationList = data.i18n.filePreviewNotificationList.replace( '{0}', prePopulationData.filesList );
                }
                /* To be added later. Not currently in html viewer
                    prePopulationData.graphicClassName = populateHTMLViewerValue( elementSelector, 'Graphic Classname:' );
                    */
                return { overwriteModeValue: data.overwriteMode.dbValue, overwriteOptionsValue: prePopulationData.overwriteMode, overwriteOptionsEnabled: isOverride,
                    graphicAttributeMappingValue: data.graphicAttributeMapping, selectedLanArrayValue: data.selectedLanArray, selectedUseArrayValue: data.selectedUseArray,
                    lanArray: languageArray, useArray: usageArray, graphicUsageValue: data.useArrayList, languageUsageValue: data.lanArrayList, filePreviewList: data.i18n.filePreviewNotificationList };
            }
        }
    }
};

export let populateListValues = function( listArray ) {
    var newArray = Array.from( { length: listArray.length } );
    var uiString = '';
    if( listArray.length === 1 ) {
        newArray[0] = listArray[0].propertyName;
        uiString = listArray[0].propertyName;
        return { newArray, uiString };
    }
    for( let i = 0; i < listArray.length; ++i ) {
        newArray[i] = listArray[i].propertyName;
        if ( i !== listArray.length - 1 ) {
            uiString += listArray[i].propertyName + ', ';
        } else {
            uiString += listArray[i].propertyName;
        }
    }
    return { newArray, uiString };
};

export let populateArrayList = function( list ) {
    let dbValList = [];
    for( var i = 0; i < list.length; ++i ) {
        if( list[ i ].dbValue === true ) {
            dbValList.push( list[ i ].propertyName );
        }
    }
    return dbValList;
};

export let comparePrePopulatedList = function( mainList, subList ) {
    for( let i = 0; i < mainList.length; ++i ) {
        if( !Array.isArray( subList ) ) {
            if( subList.toLowerCase() === mainList[i].propertyName.toLowerCase() ) {
                mainList[i].dbValue = true;
                mainList[i].selected = true;
                mainList[i].attn = true;
            }
        } else {
            let notFound = true;
            for( let j = 0; j < subList.length; ++j ) {
                //Update mainList value with subList, else conditions is for removal
                if( subList[j].toLowerCase() === mainList[i].propertyName.toLowerCase() ) {
                    mainList[i].dbValue = true;
                    mainList[i].selected = true;
                    mainList[i].attn = true;
                    notFound = false;
                    break;
                }
            }
            if( notFound ) {
                mainList[i].dbValue = false;
            }
        }
    }
    return mainList;
};

export let populateHTMLViewerArray = function( elementSelector, textTarget, delimeter ) {
    let varListString = '';
    for( let i = 0; i < elementSelector.length; i++ ) {
        if( elementSelector[i].innerText.startsWith( textTarget ) )  {
            varListString = elementSelector[i].querySelectorAll( 'td' )[1].innerText;
            break;
        }
    }
    let varListArray;
    //If there are multiple values
    if( varListString.includes( delimeter ) ) {
        varListArray = varListString.split( delimeter );
    }
    if( varListArray !== undefined ) {
        return varListArray;
    }

    return varListString;
};

export let populateHTMLViewerValue = function( elementSelector, textTarget ) {
    let varListString = '';
    for( let i = 0; i < elementSelector.length; i++ ) {
        if( elementSelector[i].innerText.startsWith( textTarget ) )  {
            varListString = elementSelector[i].querySelectorAll( 'td' )[1].innerText;
            break;
        }
    }

    return varListString;
};

export let checkImportGraphicOverwriteMode = function( data ) {
    if( data.overwriteMode.dbValue === 'overwrite' ) {
        return { overwriteOptions : { isEnabled : true } };
    }
    return { overwriteOptions : { isEnabled : false } };
};

export let getTransientFileInfos = function( data ) {
    var transientFileInfos = [];

    for( var i = 0; i < data.files.length; ++i ) {
        var fileInfo = {
            fileName: data.fileNames[ i ],
            isBinary: true,
            deleteFlag: true
        };

        transientFileInfos.push( fileInfo );
    }

    _filesToBeRelated = data.files;
    _className = data.className;
    return transientFileInfos;
};

export let updateFormData = function( data ) {
    // if index isn't set, then set to zero
    if( fmsTicketIndex === undefined ) {
        fmsTicketIndex = 0;
    }

    // create form for upload and increment index
    if( fmsTicketIndex < data.fmsTickets.length ) {
        var formData = new FormData();
        formData.append( 'fmsFile', data.files[ fmsTicketIndex].file, data.fmsTickets[ fmsTicketIndex ].transientFileInfo.fileName );

        var fileData = {
            key: 'fmsTicket',
            value: data.fmsTickets[ fmsTicketIndex ].ticket
        };

        formData.append( fileData.key, fileData.value );
        ++fmsTicketIndex;
    }
    return { formData: formData };
};

export let checkUploadsComplete = function( data ) {
    if( fmsTicketIndex < data.fmsTickets.length ) {
        eventBus.publish( 'ctm1.fmsTicketGenerated', {} );
    } else {

        if( data.importGraphicType === "importImpactPreview" ){
            eventBus.publish( 'ctm1.fileUploadedCompletePreview', {} );
            fmsTicketIndex = 0;
        } else {
            eventBus.publish( 'ctm1.fileUploadedComplete', {} );
            fmsTicketIndex = 0;
        }
    }
};

var pasteTo = function( target, objects ) {
    if( target && objects.length > 0 ) {
        pasteSvc.execute( target, objects, '' ).then( function() {
            eventBus.publish( 'cdm.relatedModified', {
                relatedModified: [ target ]
            } );
        } );
    }
};

var pasteToFolder = function( folderUid, pasteObjects ) {
    if( !folderUid || !pasteObjects ) {
        return;
    }
    var folderObject = cdm.getObject( folderUid );
    pasteTo( folderObject, pasteObjects );
};

var pasteObject = function( user, pasteObjects ) {
    var folderUid = null;

    // if a folder is selected and it is not the home folder, use that
    var ctx = appCtxService.ctx;
    if( ctx.selected && ctx.mselected.length === 1 && ctx.selected.modelType.typeHierarchyArray.indexOf( 'Folder' ) > -1 && ctx.selected.modelType.typeHierarchyArray.indexOf( 'Fnd0HomeFolder' ) === -1 ) {
        folderUid = appCtxService.ctx.selected.uid;
    } else if( user.props.newstuff_folder ) {
        // else use the new stuff folder if it's in user object
        folderUid = user.props.newstuff_folder.dbValue;
    }

    if( folderUid ) {
        pasteToFolder( folderUid, pasteObjects );
    } else {
        // else newstuff folder property is missing for user so retrieve it
        dmSvc.getProperties( [ user.uid ], [ 'newstuff_folder' ] ).then( function( values ) {
            if( values ) {
                var modelObjects = Object.values( values.modelObjects );
                for( var y = 0; y < modelObjects.length; ++y ) {
                    if( modelObjects[ y ].type === 'Newstuff Folder' ) {
                        folderUid = modelObjects[ y ].uid;

                        // save newstuff folder data back to user props so it can be used next time
                        user.props.newstuff_folder = modelObjects[ y ];
                        user.props.newstuff_folder.dbValue = folderUid;
                        break;
                    }
                }
            }

            pasteToFolder( folderUid, pasteObjects );
        } );
    }
};

export let pasteTopic = function( user, data ) {
    var pasteObjects = [];

    if( data && data.ServiceData && data.ServiceData.created && data.ServiceData.created.length > 0 ) {
        _.forEach( data.ServiceData.created, function( importedTopicUid ) {
            var modelObject = null;
            if( data.ServiceData.modelObjects ) {
                modelObject = data.ServiceData.modelObjects[ importedTopicUid ];
            } else {
                modelObject = cdm.getObject( importedTopicUid );
            }

            if( modelObject ) {
                pasteObjects.push( modelObject );
            }
        } );

        pasteObject( user, pasteObjects );
    }
};

export let pasteGraphics = function( user, data ) {
    var pasteObjects = [];
    // find the graphics objects that will be pasted
    var modelObjects = Object.values( data.eventData.importData.ServiceData.modelObjects );
    for( var y = 0; y < modelObjects.length; ++y ) {
        if( modelObjects[ y ].modelType.typeHierarchyArray.indexOf( 'GraphicOptionRevision' ) > -1 && data.eventData.importData.ServiceData.updated.includes( modelObjects[ y ].uid ) ) {
            pasteObjects.push( modelObjects[ y ] );
        }
    }

    pasteObject( user, pasteObjects );
};

export let pasteImportedObjects = function( user, data, classname ) {
    var pasteObjects = [];
    // find the DM objects that will be pasted
    var modelObjects = Object.values( data.eventData.importData.ServiceData.modelObjects );
    for( var y = 0; y < modelObjects.length; ++y ) {
        if( modelObjects[ y ].modelType.typeHierarchyArray.indexOf( classname ) > -1 ) {
            pasteObjects.push( modelObjects[ y ] );
        }
    }

    pasteObject( user, pasteObjects );
};

export let importTranslation = function( data ) {
    // TODO call new SOA

    var eventData = { source: 'toolAndInfoPanel' };
    eventBus.publish( 'complete', eventData );
};

export let getImportedName = function( data, translations ) {
    var names = [];
    if( data && data.ServiceData && data.ServiceData.modelObjects ) {
        var createdObjects = Object.values( data.ServiceData.modelObjects );
        for( var y = 0; y < createdObjects.length; ++y ) {
            if( createdObjects[ y ].modelType.typeHierarchyArray.indexOf( _className ) > -1 ) {
                names.push( createdObjects[ y ].props.object_name.uiValues );
            }
        }
    }

    return names.length === 1 ? translations.i18n.importedSelection.replace( '{0}', names[0] ) :
        translations.i18n.importedSelections.replace( '{0}', names.length ).replace( '{1}',  _filesToBeRelated.length );
};

export let getImportedGraphicsName = function( data, translations ) {
    var names = [];
    if( data && data.ServiceData && data.ServiceData.modelObjects ) {
        var createdObjects = Object.values( data.ServiceData.modelObjects );
        for( var y = 0; y < createdObjects.length; ++y ) {
            if( createdObjects[ y ].modelType.typeHierarchyArray.indexOf( _className ) > -1 && data.ServiceData.updated.includes( createdObjects[ y ].uid ) ) {
                names.push( createdObjects[ y ].props.object_name.uiValues );
            }
        }
    }

    return names.length === 1 ? translations.i18n.importedSelection.replace( '{0}', names[0] ) :
        translations.i18n.importedSelections.replace( '{0}', names.length ).replace( '{1}',  _languagesSelected * _filesToBeRelated.length );
};

export let getImportImpactMessage = function( data, context ) {
    var names = [];
    if( context && context.fileNames ) {
        for( var y = 0; y < context.fileNames.length; ++y ) {
            names.push( context.fileNames[y] );
        }
    }

    return names.length === 1 ? context.i18n.importImpactPreviewSelection.replace( '{0}', names[0] ) :
        context.i18n.importImpactPreviewSelections.replace( '{0}', names.length );
};

export let getImportedLanguageName = function( data, translations ) {
    var names = [];
    if( data && data.modelObjects ) {
        var createdObjects = Object.values( data.modelObjects );
        for( var y = 0; y < createdObjects.length; ++y ) {
            if( createdObjects[ y ].modelType.typeHierarchyArray.indexOf( _className ) > -1 ) {
                names.push( createdObjects[ y ].props.object_name.uiValues );
            }
        }
    }

    return names.length === 1 ? translations.i18n.importedSelection.replace( '{0}', names[0] ) :
        translations.i18n.importedSelections.replace( '{0}', names.length ).replace( '{1}',  _filesToBeRelated.length );
};

/**
 * Handle Import command select
 * @param {Object} data The panel's view model object
 */
export let importTypeSelectionJs = function( data ) {
    if ( data.importMappingList && data.importMappingList.dbValue.length > 0 ) {
        var newSelectedType = data.selectedType;
        newSelectedType.dbValue = data.importMapping.dbValue;
        return { selectedType: newSelectedType };
    }
};

var loadConfiguration = function() {
    localeSvc.getTextPromise( 'ContentMgmtMessages', true ).then(
        function( localTextBundle ) {
            _localizedText = localTextBundle;
        } );
};

loadConfiguration();

/**
 * Ctm1ContentMgmtImportService factory
 */

export default exports = {
    compareListValues,
    comparePrePopulatedList,
    getTypeFilters,
    getImportGraphicOptionInputs,
    getImpactReportInputs,
    getImportInputs,
    getImportTranslationInputs,
    getImportTopicInputs,
    getImportDitaMapInputs,
    setGraphicUsagesFromMapping,
    checkLanguageAndUsageArrays,
    updateDitaMapFilename,
    checkImportGraphicOverwriteMode,
    getTransientFileInfos,
    updateFormData,
    checkUploadsComplete,
    pasteTopic,
    pasteGraphics,
    pasteImportedObjects,
    previewFileTypeSelection,
    prePopulateImportContentPanel,
    importTranslation,
    getImportedName,
    getImportedLanguageName,
    getImportedGraphicsName,
    importTypeSelectionJs,
    handleFileChangeResponse,
    getAndUpdateFmsTicketIndex,
    updatePropertyValArr,
    setImportGraphicOption,
    setImpactPreview,
    getImportImpactMessage
};
