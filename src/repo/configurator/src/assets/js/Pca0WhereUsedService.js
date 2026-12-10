// Copyright (c) 2024 Siemens

/**
 * @module js/Pca0WhereUsedService
 */
import appCtxService from 'js/appCtxService';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import dialogService from 'js/dialogService';
import localeService from 'js/localeService';
import uwPropertyService from 'js/uwPropertyService';
import _ from 'lodash';

/**
 * Preference name for Settings in Where is used tab
 */
const _settingsPreferenceName = veConstants.PCA_WHERE_USED_SETTINGS_PREFERENCE;

/**
 * Locale text Bundle for 'Configurator Explorer Messages'
 */
const localeTextBundle = localeService.getLoadedText( 'ConfiguratorExplorerMessages' );

/**
 * Get the value of the preference entries for Where Used
 * @return {Array} Collection of Settings as per Preference Entries
 */
let _getSettingPreferenceValue = () => {
    let showAllRevisions;
    let showDataFromAllContexts;
    let sectionsVisibility = {};

    // Expected Preference Format:
    // [ 'showAllRevisions:false', 'showDataFromAllContexts:true', 'section_showContexts:true', 'section_showConstraints:true', 'section_showVariants:true' ] );

    let settingsMap = appCtxService.getCtx( 'preferences' )[ _settingsPreferenceName ];
    if( _.isUndefined( settingsMap ) ) {
        settingsMap = [];
    }
    for( let settingsEntry of settingsMap ) {
        let [ preferenceEntry, preferenceValue ] = settingsEntry.split( ':' );
        preferenceValue = preferenceValue.toLowerCase() === 'true';
        switch ( preferenceEntry ) {
            case veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS:
                showAllRevisions = preferenceValue;
                break;
            case veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS:
                showDataFromAllContexts = preferenceValue;
                break;
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS:
                sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS ] = preferenceValue;
                break;
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS:
                sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS ] = preferenceValue;
                break;
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS:
                sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS ] = preferenceValue;
                break;
        }
    }
    return [ showAllRevisions, showDataFromAllContexts, sectionsVisibility ];
};

/**
 * Update the value of the preference for Where Used
 * @param {Object} updatedSettings updated set of Settings
 */
let _setSettingsInPreference = updatedSettings => {
    const settings = [];
    const preferenceSettings = [
        veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS,
        veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS,
        veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS,
        veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS,
        veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS
    ];

    preferenceSettings.forEach( entry => {
        switch ( entry ) {
            case veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS:
            case veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS:
                settings.push( entry + ':' + String( updatedSettings[ entry ] ) );
                break;
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS:
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS:
            case veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS:
                settings.push( entry + ':' + String( updatedSettings.sectionsVisibility[ entry ].value ) );
                break;
        }
    } );
    appCtxService.updatePartialCtx( 'preferences.' + _settingsPreferenceName, settings );
};

/**
 * Process visibility flags for Sections based on item type of selection in PWA
 * Flags 'isSettingsOptionVisible' and 'isSectionVisibleInUI' are updated based on PWA selection
 * NOTE: 'value' is never updated (it always must reflect preference value)
 * @param {ViewModelTreeNode} selection - item selected in SubPanelContext
 * @param {Object} settings - collection of Settings for Where Used
 */
let _processSectionsVisibility = ( selection, settings ) => {
    // Logic for section Visibility in the UI 'isSectionVisibleInUI':
    // - Preference Value takes priority: if pref is false, section won't be shown
    // - If Pref is true, evaluate visibility based on PWA selection type
    // Logic for Option 'isSettingsOptionVisible': based on PWA selection type

    // If PWA selection is Model Family, 'Contexts' section should be hidden.
    // Set the flag to hide the option in Settings
    const modelFamilyArray = [ 'Cfg0AbsModel', 'Cfg0AbsModelFamily' ];
    const includesModelFamily = _.some( modelFamilyArray, entry => selection.modelType.typeHierarchyArray.includes( entry ) );
    let contextsPrefValue = settings.sectionsVisibility.section_showContexts.value;
    settings.sectionsVisibility.section_showContexts.isSectionVisibleInUI = contextsPrefValue && !includesModelFamily;
    settings.sectionsVisibility.section_showContexts.isSettingsOptionVisible = !includesModelFamily;

    // If PWA selection is Group, 'Constraints' and 'Variants' sections should be hidden.
    // Set the flags to hide the options in Settings
    const groupType = 'Cfg0AbsFamilyGroup';
    const includesGroup = selection.modelType.typeHierarchyArray.includes( groupType );
    let constraintsPrefValue = settings.sectionsVisibility.section_showConstraints.value;
    settings.sectionsVisibility.section_showConstraints.isSectionVisibleInUI = constraintsPrefValue && !includesGroup;
    settings.sectionsVisibility.section_showConstraints.isSettingsOptionVisible = !includesGroup;

    let variantsPrefValue = settings.sectionsVisibility.section_showVariants.value;
    settings.sectionsVisibility.section_showVariants.isSectionVisibleInUI = variantsPrefValue && !includesGroup;
    settings.sectionsVisibility.section_showVariants.isSettingsOptionVisible = !includesGroup;
};

/**
 * Initialize Settings
 * - First, get value from Preference
 * - If preference doesn't hold a value, use default values
 * - Enforce hidden visibility based ion hierarchy, as needed
 * @param {Object} vmSettings - View Model Atomic Data <settings>
 * @param {ViewModelTreeNode} subPanelContextSelection - item selected in SubPanelContext
 */
let _initSettings = ( vmSettings, subPanelContextSelection ) => {
    // Clear before re-initializing
    const settings = {
        sectionsVisibility: {}
    };

    // Use default values if something is not set (i.e. parameters added a different times)
    const [ showAllRevisions, showDataFromAllContexts, sectionsVisibility ] = _getSettingPreferenceValue();

    // Show All Revisions
    settings[ veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS ] = !_.isUndefined( showAllRevisions ) ? showAllRevisions : veConstants.WHERE_USED_CONSTANTS.DEFAULT_SETTINGS.SHOW_ALL_REVISIONS;

    // Show Data from All Contexts
    settings[ veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS ] = !_.isUndefined( showDataFromAllContexts ) ?
        showDataFromAllContexts : veConstants.WHERE_USED_CONSTANTS.DEFAULT_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS;

    // Sections Visibility: show all sections by default if preference is not provided
    // Show Contexts
    let contextsValue = !_.isUndefined( sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS ] ) ?
        sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS ] : true;
    settings.sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONTEXTS ] = {
        value: contextsValue,
        isSectionVisibleInUI: contextsValue,
        isSettingsOptionVisible: true
    };

    // Show Constraints
    let constraintsValue = !_.isUndefined( sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS ] ) ?
        sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS ] : true;
    settings.sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_CONSTRAINTS ] = {
        value: constraintsValue,
        isSectionVisibleInUI: constraintsValue,
        isSettingsOptionVisible: true
    };

    // Show Variants
    let variantsValue = !_.isUndefined( sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS ] ) ?
        sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS ] : true;
    settings.sectionsVisibility[ veConstants.WHERE_USED_SETTINGS.SECTION_SHOW_VARIANTS ] = {
        value: variantsValue,
        isSectionVisibleInUI: variantsValue,
        isSettingsOptionVisible: true
    };

    _processSectionsVisibility( subPanelContextSelection, settings );

    // Update atomic data
    vmSettings.setAtomicData( settings );
};

/**
 * Update xrtContext on Object set
 * Update binding 'triggerReloadKey'(mapped to key element of the object set)
 * to trigger data reload
 * @param {Object} vmObjectSet - contexts/constraints/variants objectSet atomic data
 * @param {Object} xrtContext - xrtContext (used to create searchInputCriteria for performSearchViewModel5 SOA)
 */
let _reloadObjectSet = ( vmObjectSet, xrtContext ) => {
    let objectSet = { ...vmObjectSet.getAtomicData() };
    objectSet.xrtContext = xrtContext;

    // Update key attribute within for each objectSet component
    // Any value can be used: here we use a random number
    const triggerReloadKey = Math.floor( Math.random() * 100 );
    objectSet.triggerReloadKey = triggerReloadKey;
    vmObjectSet.setAtomicData( objectSet );
};

/**
 *   Export APIs section starts
 */
let exports = {};

/**
 * onMount lifecycleHook
 * Initialize VM data and settings
 * @param {Object} subPanelContext - SubPanelContext
 * @param {Object} vmSettings - View Model Atomic Data <settings>
 * @return {Object} updated sectionExpStatusCache to be dispatched on VM
 */
export let handleInitActions = ( subPanelContext, vmSettings ) => {
    // Initialize Settings
    _initSettings( vmSettings, subPanelContext.selection[ 0 ] );

    // Initialize with all sections expanded by default
    let sectionExpStatusCache = {
        contextsExpanded: true,
        constraintsExpanded: true,
        variantsExpanded: true
    };

    // Get/Set status of expand/collapse state for all sections
    const sectionsExpMapJSON = sessionStorage.getItem( veConstants.CONSTRAINTS_WHERE_USED_SECTIONS_EXP_MAP );
    let sectionsExpCacheFromStorage = {};
    if( !_.isNull( sectionsExpMapJSON ) && !_.isUndefined( sectionsExpMapJSON ) ) {
        sectionsExpCacheFromStorage = JSON.parse( sectionsExpMapJSON );

        // <Where is Used> in Contexts
        if( sectionsExpCacheFromStorage.hasOwnProperty( 'contextsExpanded' ) ) {
            sectionExpStatusCache.contextsExpanded = sectionsExpCacheFromStorage.contextsExpanded;
        }

        // <Where is Used> in Constraints
        if( sectionsExpCacheFromStorage.hasOwnProperty( 'constraintsExpanded' ) ) {
            sectionExpStatusCache.constraintsExpanded = sectionsExpCacheFromStorage.constraintsExpanded;
        }

        // <Where is Used> in Variants
        if( sectionsExpCacheFromStorage.hasOwnProperty( 'variantsExpanded' ) ) {
            sectionExpStatusCache.variantsExpanded = sectionsExpCacheFromStorage.variantsExpanded;
        }
    } else {
        // Create info on SessionStorage
        sessionStorage.setItem(
            veConstants.CONSTRAINTS_WHERE_USED_SECTIONS_EXP_MAP,
            JSON.stringify( sectionExpStatusCache )
        );
    }

    // Define Search Criteria for the sections
    const configuratorCtx = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    const perspective = _.get( configuratorCtx, 'configPerspective' );
    const settings = { ...vmSettings.getAtomicData() };
    const xrtContext = {
        configPerspective: perspective.uid,
        allRevisions: settings.showAllRevisions,
        allContexts: settings.showDataFromAllContexts
    };

    return {
        sectionExpStatusCache: sectionExpStatusCache,
        pwaSelectionData: subPanelContext.selection,
        xrtContext: xrtContext
    };
};

/**
 * Update VM data and Session storage when a section is expanded/collapsed
 * if a section is expanded, evaluate if xrtContext update is needed
 * @param {Object} sectionExpStatusCache VM data info container of expansion status of all sections
 * @param {Boolean} cacheEntryId true if panel is collapsed from eventData
 * @param {Boolean} isCollapsed true if panel is collapsed from eventData
 * @param {Object} xrtContext - xrtContext used to create searchInputCriteria for performSearchViewModel5 SOA
 * @param {Object} vmObjectSet - contexts/constraints/variants objectSet atomic data
 * @param {Boolean} isSectionOutOfSync true if section content is flagged as outdated and must be reloaded
 * @returns {Object} updated sectionExpStatusCache and out-of-sync flag
 */
export let updateSectionExpStatus = ( sectionExpStatusCache, cacheEntryId, isCollapsed, xrtContext, vmObjectSet, isSectionOutOfSync ) => {
    // Get/Set status of expand/collapse state for all sections
    let sectionsExpMapJSON = sessionStorage.getItem( veConstants.CONSTRAINTS_WHERE_USED_SECTIONS_EXP_MAP );
    let sectionsExpCacheFromStorage = !_.isNull( sectionsExpMapJSON ) && !_.isUndefined( sectionsExpMapJSON ) ? JSON.parse( sectionsExpMapJSON ) : {};

    // Update local cache and Session Storage
    sectionExpStatusCache[ cacheEntryId ] = !isCollapsed;
    sectionsExpCacheFromStorage[ cacheEntryId ] = !isCollapsed;
    sessionStorage.setItem( veConstants.CONSTRAINTS_WHERE_USED_SECTIONS_EXP_MAP, JSON.stringify( sectionsExpCacheFromStorage ) );

    // If section is being expanded and its content is outdated:
    // we need to refresh the objectSet
    if( !isCollapsed && isSectionOutOfSync ) {
        _reloadObjectSet( vmObjectSet, xrtContext );
        isSectionOutOfSync = !isSectionOutOfSync;
    }
    return { sectionExpStatusCache, isSectionOutOfSync };
};

/**
 * Initialize Settings Panel with data from Grid Settings atomic data
 * @param {Object} vmSettings - View Model Atomic Data <settings> passed from parent component
 * @returns {Object} Info Container of active settings to initialize data and components in Settings Panel
 */
export let initializeSettingsPanel = vmSettings => {
    let settings = { ...vmSettings.getValue() };
    let settingsProps = {};

    // Show All Revisions
    settingsProps[ veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS ] = settings[ veConstants.WHERE_USED_SETTINGS.SHOW_ALL_REVISIONS ];

    // Show Data from All Contexts
    let currentSublocation = appCtxService.getCtx( 'locationContext.ActiveWorkspace:SubLocation' );
    settingsProps.canShowDataFromAllContexts = currentSublocation !== 'Pca0VariabilityExplorerModelsSubLocation';
    settingsProps[ veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS ] = settings[ veConstants.WHERE_USED_SETTINGS.SHOW_DATA_FROM_ALL_CONTEXTS ];

    // Sections Visibility
    settingsProps.sectionsVisibility = [];
    let sectionsVisibilityFromSettings = settings.sectionsVisibility;

    let isAtLeastOneSectionToggledOn = false;
    for( let sectionVisibilityEntry in sectionsVisibilityFromSettings ) {
        let propertyName = sectionVisibilityEntry;

        // Display localized Settings Name if available
        let propertyDisplayValue = localeTextBundle.hasOwnProperty( sectionVisibilityEntry ) ?
            localeTextBundle[ sectionVisibilityEntry ] : sectionVisibilityEntry;

        let settingEntry = sectionsVisibilityFromSettings[ sectionVisibilityEntry ];

        // Only show the settings that need to be shown according to PWA selection
        if( settingEntry.isSettingsOptionVisible ) {
            let propertyValue = settingEntry.value;
            if( propertyValue ) {
                isAtLeastOneSectionToggledOn = true;
            }
            let checkBoxProperty = uwPropertyService.createViewModelProperty(
                propertyName, // Property internal name
                propertyDisplayValue, // Property display name
                'BOOLEAN', // DataType
                Boolean( propertyValue ), // DB value
                '' ); // displayValuesIn
            checkBoxProperty.propertyLabelDisplay = 'PROPERTY_LABEL_AT_RIGHT';
            checkBoxProperty.propInternalVal = propertyName;
            checkBoxProperty.isEditable = true;
            settingsProps.sectionsVisibility.push( checkBoxProperty );
        }
    }
    settingsProps.isAtLeastOneSectionToggledOn = isAtLeastOneSectionToggledOn;

    return settingsProps;
};

/**
 * Handle updates on a toggle property in Settings panel
 * @param {Array} sectionsVisibility list of flags to set the visibility of each section
 * @returns {Boolean} true if visibility was modified in any sections and at least one section is toggled ON
 */
export let handleSectionsVisibilityChanged = sectionsVisibility => {
    let isAnySectionsVisibilitySettingDirty = false;
    let isAtLeastOneSectionToggledOn = false;
    sectionsVisibility.forEach( sectionVisibilityEntry => {
        if( sectionVisibilityEntry.valueUpdated &&
            sectionVisibilityEntry.value !== sectionVisibilityEntry.newValue ) {
            isAnySectionsVisibilitySettingDirty = true;
            if( sectionVisibilityEntry.newValue ) {
                isAtLeastOneSectionToggledOn = true;
            }
        } else if( sectionVisibilityEntry.value ) {
            isAtLeastOneSectionToggledOn = true;
        }
    } );
    return { isAnySectionsVisibilitySettingDirty, isAtLeastOneSectionToggledOn };
};

/**
 * Apply Settings
 * Update Settings preference
 * Update XRT context
 * Trigger Data reload if needed
 * @param {Object} settingsFromPanel - settings (Settings Panel ViewModel data)
 * @param {Object} vmSettings - View Model Atomic Data <settings>
 * @param {String} popupId - popupId of dialog
 * @return {Object} set of Boolean flags/Objects to trigger update
 */
export let applySettings = ( settingsFromPanel, vmSettings, popupId ) => {
    let settings = { ...vmSettings.getAtomicData() };

    // Initialize flags for triggering data reload
    let mustTriggerDataReload = false;

    // Show All Revisions
    if( settingsFromPanel.showAllRevisions.valueUpdated &&
        settingsFromPanel.showAllRevisions.dbValue !== settings.showAllRevisions ) {
        settings.showAllRevisions = settingsFromPanel.showAllRevisions.dbValue;
        mustTriggerDataReload = true;
    }

    // Show Data from All Contexts
    if( settingsFromPanel.showDataFromAllContexts.valueUpdated &&
        settingsFromPanel.showDataFromAllContexts.dbValue !== settings.showDataFromAllContexts ) {
        settings.showDataFromAllContexts = settingsFromPanel.showDataFromAllContexts.dbValue;
        mustTriggerDataReload = true;
    }

    // Sections
    settingsFromPanel.sectionsVisibility.forEach( sectionVMO => {
        let propName = sectionVMO.propertyName;
        if( sectionVMO.valueUpdated && sectionVMO.dbValue !== settings.sectionsVisibility[ propName ].value ) {
            settings.sectionsVisibility[ propName ].value = sectionVMO.dbValue;
            settings.sectionsVisibility[ propName ].isSectionVisibleInUI = sectionVMO.dbValue;
        }
    } );

    // Update preference
    _setSettingsInPreference( settings );

    // Close dialog
    dialogService.closeDialog( 'INFO_PANEL_CONTEXT', popupId );

    // Update Atomic Data
    vmSettings.setAtomicData( settings );

    // Update xrtContext
    const configuratorCtx = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    const perspective = _.get( configuratorCtx, 'configPerspective' );
    const xrtContext = {
        configPerspective: perspective.uid,
        allRevisions: settings.showAllRevisions,
        allContexts: settings.showDataFromAllContexts
    };
    return { mustTriggerDataReload, xrtContext };
};

/**
 * Update visibility flags for Sections based on item type of selection in PWA
 * Update Settings
 * @param {ViewModelTreeNode} subPanelContextSelection - item selected in SubPanelContext
 * @param {Object} vmSettings - View Model Atomic Data <settings>
 */
export let updateSectionsVisibility = ( subPanelContextSelection, vmSettings ) => {
    const settings = { ...vmSettings.getAtomicData() };
    _processSectionsVisibility( subPanelContextSelection, settings );
    vmSettings.setAtomicData( settings );
};

/**
 * Trigger data reload on each object-set if needed.
 * (data reload is necessary for expanded sections only).
 * Update flags to mark objectSet as out-of-sync (this will trigger reload when section is expanded)
 * @param {Boolean} isSectionExpanded - true if section is expanded
 * @param {Object} vmObjectSet - contexts/constraints/variants atomic data
 * @param {Object} xrtContext - xrtContext (used to create searchInputCriteria for performSearchViewModel5 SOA)
 * @returns {Object} updated set of out-of-sync flags to guide the reload of object-set components
 */
export let refreshObjectSet = ( isSectionExpanded, vmObjectSet, xrtContext ) => {
    // Object sets must be refreshed in case of
    // 1) PWA selection change
    // 2) settings change
    // Note: if it was only scenario 1):
    // -------key could have been set in html to {{props.subPanelContext.selection[0].uid}}
    // -------and there would not be any need for any API (everything would be handled automatically by objectSet component)
    // but we need to enfore data reload for applySettings (props.subPanelContext.selection being the same)

    // If section is expanded, objectSet is automatically refreshed (because of update of key element)
    // If section is collapsed, we do not want to make a SOA call: we need to destroy the component.
    // ---- Hence, we consider the section content as out-of-sync
    // ---- When section gets expanded, new SOA will be made to take care of loading fresh data
    let isSectionOutOfSync = !isSectionExpanded;
    if( isSectionExpanded ) {
        _reloadObjectSet( vmObjectSet, xrtContext );
    }
    return isSectionOutOfSync;
};

/**
 * Return PWA selection to update ViewModel data
 * @param {Object} subPanelContext - SubPanelContext
 * @returns {Array} selected item (1-element Array)
 */
export let updatePwaSelection = subPanelContext => {
    return subPanelContext.selection;
};

/**
 * Update 'reloadObjectSet' flag of <reloadObjectSetState> atomic data.
 * This will be used to decide if component reload is needed
 * @param {Object} reloadObjectSetState - Reload objectSet State
 */
export let setReloadWhereUsedTableFlag = reloadObjectSetState => {
    reloadObjectSetState.reloadObjectSet =  true;
};

/**
 * update 'smartObjSet' flag of input object set. This will trigger reload of objectSet content
 * @param {Object} vmObjectSet - contexts/constraints/variants objectSet data
 */
export let updateSmartObjSetFlag = ( vmObjectSet ) => {
    let objectSet = { ...vmObjectSet.getValue() };
    objectSet.objsetdata.smartObjSet = vmObjectSet.fullScreenState.value;
    vmObjectSet.update( objectSet );
};

export default exports = {
    handleInitActions,
    updateSectionExpStatus,
    initializeSettingsPanel,
    handleSectionsVisibilityChanged,
    applySettings,
    updateSectionsVisibility,
    refreshObjectSet,
    updatePwaSelection,
    setReloadWhereUsedTableFlag,
    updateSmartObjSetFlag
};
