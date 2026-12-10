// Copyright (c) 2022 Siemens

/**
 * Helper service for Pca0FamilyService
 *
 * @module js/Pca0FamilyService
 */
import Pca0FscValue from 'viewmodel/Pca0FscValueViewModel';
import AwCommandPanelSection from 'viewmodel/AwCommandPanelSectionViewModel';
import AwIcon from 'viewmodel/AwIconViewModel';
import AwIconButton from 'viewmodel/AwIconButtonViewModel';
import appCtxSvc from 'js/appCtxService';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import _ from 'lodash';
let exports = {};

const localeTextBundle = localeService.getLoadedText( 'FullScreenConfigurationMessages' );

/**
 * Get allowed range component
 * @param {String} allowedRange - allowed range text
 * @returns {HTMLElement} To render allowed range
 */
const _allowedRangeComponent = ( allowedRange ) => {
    const allowedRangeText = localeTextBundle.allowedRange;
    return  <div className='aw-cfg-rangeInfo'>
        <span className='aw-widgets-propertyLabel'>{allowedRangeText} </span>
        <span>{allowedRange}</span>
    </div>;
};

/**
 * Helps to get family level selections
 * @param {Object} family - Family level object
 * @param {Object} fscContext - appContext global object
 * @param {Object} fields - Holds component details
 * @param {Boolean} isAnySelected - If select any feature
 * @param {Boolean} isNoneSelected - If select no features
 * @returns {HTMLAllCollection} Component list
 */
const familyPresentor = ( family, fscContext, fields, isAnySelected, isNoneSelected ) => {
    let selectAnyComponent = null;
    let selectNoneComponent = null;
    let addFeatureComponent = null;
    let unconfiguredComponent = null;
    let multiSelectInfoComponent = null;
    const isBooleanFamily = family.familyType === 'Boolean';
    const isOptionalFamily = family.cfg0IsDiscretionary;
    const { selectAny, selectNone, addFeature, unconfiguredFamily, multiSelectFamily } = fields;
    const allowedFamilySelection = family.allowedSelectionStates === 2;
    const selectedComponentClass = 'aw-state-selected';
    selectAny.fielddata.tooltip = localeTextBundle.selectAny;
    selectAny.fielddata.uiValue = localeTextBundle.selectAny;
    selectAny.fielddata.uiValues = [ localeTextBundle.selectAny ];
    selectNone.fielddata.tooltip = localeTextBundle.selectNone;
    selectNone.fielddata.uiValue = localeTextBundle.selectNone;
    selectNone.fielddata.uiValues = [ localeTextBundle.selectNone ];
    addFeature.fielddata.tooltip = localeTextBundle.addFeature;
    addFeature.fielddata.uiValue = localeTextBundle.addFeature;
    addFeature.fielddata.uiValues = [ localeTextBundle.addFeature ];
    unconfiguredFamily.fielddata.tooltip = localeTextBundle.isUnconfigured;
    unconfiguredFamily.fielddata.uiValue = localeTextBundle.isUnconfigured;
    unconfiguredFamily.fielddata.uiValues = [ localeTextBundle.isUnconfigured ];
    if ( !family.singleSelect ) {
        multiSelectFamily.fielddata.tooltip =  localeTextBundle.aw_multi_select_message;
        multiSelectInfoComponent = <AwIconButton id='Pca0MultiSelectFamily' command={multiSelectFamily}></AwIconButton>;
    }

    if ( !fscContext.guidedMode && !isBooleanFamily && isOptionalFamily && family.singleSelect ) {
        selectAnyComponent = <AwIconButton id='Pca0FamilySelectionForAny' command={selectAny} className={ isAnySelected ? selectedComponentClass : ''}></AwIconButton>;
        selectNoneComponent = <AwIconButton id='Pca0FamilySelectionForNone' command={selectNone} className={ isNoneSelected ? selectedComponentClass : ''}></AwIconButton>;
    }
    if ( allowedFamilySelection && _.isNull( selectNoneComponent ) ) {
        selectNoneComponent = <AwIconButton id='Pca0FamilySelectionForNone' command={selectNone} className={ isNoneSelected ? selectedComponentClass : ''}></AwIconButton>;
    }
    if ( family.isFreeForm || family.familyType === 'Integer' || family.familyType === 'Floating Point' || family.familyType === 'Date' ) {
        addFeatureComponent = <AwIconButton id='Pca0AddFreeFormRange' command={addFeature}></AwIconButton>;
    }
    if ( family.isUnconfigured ) {
        unconfiguredComponent = <AwIconButton id='Pca0IsFamilyUnConfigured' command={unconfiguredFamily}></AwIconButton>;
    }
    return { selectAnyComponent, selectNoneComponent, addFeatureComponent, unconfiguredComponent, multiSelectInfoComponent };
};

/**
 * Rendering method
 *
 * @param {Object} props - props
 * @returns {Object} - Returns view
 */
export const pca0FamilyRenderFunction = ( props ) => {
    let { family, famIndex, textsettings, textui, fields } = props;
    let fscContext = appCtxSvc.getCtx( 'fscContext' );

    const getShowEnumeratedRange = () => {
        return !appCtxSvc.getCtx( props.variantcontext ).guidedMode;
    };

    const fetchEachValue = ( value, family, configuid, famIndex, featureIndex ) => {
        return (
            <Pca0FscValue  valueaction='selectFeature' key={value.optValueStr + featureIndex}
                famIndex={famIndex} index={featureIndex} variantcontext='fscContext'
                family={family}  value={value}
                configuid={configuid} textsettings={textsettings} textui={textui}></Pca0FscValue>
        );
    };
    const classes = 'aw-cfg-familySection ' + ( family.isHighlighted ? 'aw-cfg-familyHighlightedForCompletenessCheck' : '' );
    const familyName = family.familyDisplayName;
    const isFamilyCollapsed = family.isCollapsed;
    const familyCmdContext = { family:family, famIndex: famIndex, showEnumeratedRange:  getShowEnumeratedRange(), configPerspectiveUid:props.configuid  };
    // If single select family, then show the message "This is a single select family" else don't show such message in case of Multi-select
    const singleSelectMsgComponent = !fscContext.guidedMode && family.singleSelect ? <div><span>{localeTextBundle.aw_single_select_message}</span></div> : null;
    const allowedRangeComponent = family.allowedRange ? _allowedRangeComponent( family.allowedRange ) : null;
    const familyValues = _.get( props, 'family.values' );
    // Family selection component
    const getFamilySystemIndicators = () => {
        let requiredFamilyIndicator = !family.complete ? <div style={ { fontSize: 'xx-large', color: '#005f87' }}>*</div> : null;
        const isAnySelected = family.selectionState === 1 || family.selectionState === 5 || family.selectionState === 9;
        const isNoneSelected = family.selectionState === 2 || family.selectionState === 6 || family.selectionState === 10;
        const defaultSelectedFamily = family.selectionState === 5 || family.selectionState === 6;
        const systemSelectedFamily = family.selectionState === 9 || family.selectionState === 10;
        const defaultFamilySelectionIcon = <AwIcon iconId='indicatorDefaultSelection' className='aw-cfg-familyIndicatorIcon'></AwIcon>;
        const systemFamilySelectionIcon = <AwIcon iconId='indicatorSystemSelection' className='aw-cfg-familyIndicatorIcon'></AwIcon>;
        return { requiredFamilyIndicator, isAnySelected, isNoneSelected, defaultSelectedFamily, systemFamilySelectionIcon, defaultFamilySelectionIcon, systemSelectedFamily };
    };

    // This returns a customized family component, show family selection on demand
    const getFamilyDetails = ( caption, initiallyCollapsed, titlekey, familyValues, props, famIndex, fscContext, family ) => {
        const { requiredFamilyIndicator, isAnySelected, isNoneSelected, defaultSelectedFamily, systemFamilySelectionIcon, defaultFamilySelectionIcon, systemSelectedFamily }
         = getFamilySystemIndicators();
        const { multiSelectInfoComponent, selectAnyComponent, selectNoneComponent, unconfiguredComponent, addFeatureComponent }
         = familyPresentor( family, fscContext, fields, isAnySelected, isNoneSelected );
        return<>
            <details
                className='sw-section aw-panelSection flex-shrink align-self-stretch afx-content-background'
                caption={caption}
                data-locator={'titlekey-' + titlekey}
                open={!initiallyCollapsed}>
                <summary
                    role='button'
                    tabIndex={-1} className='aw-cfg-fscDiv sw-column sw-panel-summary aw-layout-collapsiblePanelSectionTitle collapsible'>
                    <div className='sw-row sw-sectionTitleContainer'>
                        <div className='sw-column sw-sectionTitle' title={caption}>{caption}</div>
                        <div className='sw-row'>
                            { requiredFamilyIndicator }
                            { multiSelectInfoComponent }
                            { defaultSelectedFamily && defaultFamilySelectionIcon }
                            { systemSelectedFamily && systemFamilySelectionIcon }
                            { isAnySelected && selectAnyComponent }
                            { isNoneSelected && selectNoneComponent }
                            { family.isUnconfigured && unconfiguredComponent }
                            <div className='aw-cfg-fscHidden'>
                                { !isAnySelected && selectAnyComponent}
                                { !isNoneSelected && selectNoneComponent}
                                {addFeatureComponent}
                            </div>
                        </div>
                    </div>
                </summary>
                { allowedRangeComponent }
                <div className={ textsettings && textsettings.showMultiFeatureCol ? 'aw-cfg-textFamily aw-cfg-fscFamilyWidth' : 'aw-cfg-textFamily'}>
                    {
                        familyValues && familyValues.map( ( value, featureIndex ) =>
                            fetchEachValue( value, props.family, props.configuid, famIndex, featureIndex ) )
                    }
                </div>
            </details>
            <aw-dialog action={props.actions.rangeDialog}></aw-dialog>
        </>;
    };

    if ( textsettings && textui ) {
        return getFamilyDetails( familyName, isFamilyCollapsed, familyName, familyValues, props, famIndex, fscContext, family );
    }
    return (
        <div id={'pca0FeaturesFamilies_' + family.familyStr } >
            <AwCommandPanelSection alignment='HORIZONTAL' className={classes}
                caption={familyName} collapsed={isFamilyCollapsed} anchorPosition='RIGHT' anchor='aw_cfgFamilyCommandBar'
                context={familyCmdContext}
                title={familyName}>
                { singleSelectMsgComponent }
                { allowedRangeComponent }
                <div className={ textsettings && textsettings.showMultiFeatureCol ? 'aw-cfg-fscFamilyWidth' : ''}>
                    {
                        familyValues && familyValues.map( ( value, featureIndex ) =>
                            fetchEachValue( value, props.family, props.configuid, famIndex, featureIndex ) )
                    }
                </div>
            </AwCommandPanelSection>
        </div>

    );
};

/**
 * Updates selection on family level in text mode.
 * @param {Object} family family details
 * @param {Number} famIndex family index in VMO array
 * @param {Object} variantcontext context name like 'fscContext'
 * @param {String} configuid uid of perspective
 * @param {Boolean} selectAny if user selects on any then true else false
 */
export const updateFamilySelection = ( family, famIndex, variantcontext, configuid, selectAny ) => {
    const familyCmdContext = { family:family, famIndex: famIndex, showEnumeratedRange:  !appCtxSvc.getCtx( variantcontext ).guidedMode, configPerspectiveUid: configuid  };
    if ( selectAny ) {
        eventBus.publish( 'Pca0Features.setAnySelectionForFamily', { commandContext: familyCmdContext } );
    } else {
        eventBus.publish( 'Pca0Features.setNoneSelectionForFamily', { commandContext: familyCmdContext } );
    }
};

/**
 * Helps to open range dialog as per user selection in free form or enumerated family in text mode.
 * @param {Object} family selected family details
 * @param {Number} famIndex family index in VMO array
 * @param {String} variantcontext context name like 'fscContext'
 * @param {String} configuid uid of context
 */
export const openRangeDialog = ( family, famIndex, variantcontext, configuid ) => {
    const familyCmdContext = { family:family, famIndex: famIndex, showEnumeratedRange:  !appCtxSvc.getCtx( variantcontext ).guidedMode, configPerspectiveUid: configuid  };
    if ( family.isFreeForm ) {
        eventBus.publish( 'Pca0Features.addInlineFreeFormFeature', { commandContext: familyCmdContext } );
    } else {
        const popupAction = appCtxSvc.getCtx( 'globalDialog' );
        const inputData =  {
            options: {
                global: true,
                view: 'Pca0AddRangeFeaturePanel',
                placement: 'right',
                parent: '.aw-layout-workarea',
                width: 'SMALL',
                height: 'FULL',
                isCloseVisible: false,
                isPinUnpinEnabled: true,
                subPanelContext: {
                    sourceID: 'fscFreeFormRangeExpPanel',
                    commandContext: familyCmdContext,
                    contextKey: 'fscContext',
                    enumeratedMode: true
                }
            }
        };
        popupAction.show( inputData.options );
    }
};

export default exports = {
    pca0FamilyRenderFunction,
    updateFamilySelection,
    openRangeDialog
};
