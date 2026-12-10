// Copyright (c) 2022 Siemens

/**
 * Defines {@link helpAboutService} which provides services for the help about command
 *
 * @module js/helpAboutService
 */
import appCtxService from 'js/appCtxService';
import cfgSvc from 'js/configurationService';
import localeSvc from 'js/localeService';
import uwPropertySvc from 'js/uwPropertyService';

/** object to export */
let exports = {};

const getConcatBuildTime = ( x ) => {
    var y = x.getFullYear().toString();
    var m = ( x.getMonth() + 1 ).toString();
    var d = x.getDate().toString();
    var h = x.getHours().toString();
    var min = x.getMinutes().toString();
    d.length === 1  && ( d = '0' + d );
    m.length === 1  && ( m = '0' + m );
    h.length === 1  && ( h = '0' + h );
    min.length === 1  && ( min = '0' + min );
    return y + m + d + h + min;
};

export let getAboutProperties = async function( ) {
    let build;
    let buildId;
    let clientBuildTime;
    let clientFramework;
    let clientViewer;
    let sessionLog;
    let copyrightText = '';
    let buildTime;

    let versionConstants = await cfgSvc.getCfg( 'versionConstants' );
    let solutionDef = await cfgSvc.getCfg( 'solutionDef' );
    if( versionConstants ) {
        buildTime = getConcatBuildTime( new Date( versionConstants.buildTimeRaw ) );
    }

    build = uwPropertySvc.createViewModelProperty( 'build', solutionDef.solutionName, 'STRING', solutionDef.solutionVersion, [ solutionDef.solutionVersion ] );

    buildId = uwPropertySvc.createViewModelProperty( 'buildId', localeSvc.getLoadedTextFromKey( 'Awp0ShowHelpAboutMessages.buildId' ), 'STRING', appCtxService.ctx.tcSessionData.TCServerVersion, [ appCtxService.ctx.tcSessionData.TCServerVersion ] );

    clientBuildTime = uwPropertySvc.createViewModelProperty( 'clientBuildTime', localeSvc.getLoadedTextFromKey( 'Awp0ShowHelpAboutMessages.clientBuildTime' ), 'STRING', buildTime, [ buildTime ] );

    if( versionConstants && versionConstants.afx ) {
        let clientFrameworkVersion = versionConstants.afx.version;
        if ( clientFrameworkVersion.includes( '-' ) ) {
            clientFramework = uwPropertySvc.createViewModelProperty( 'clientFramework', localeSvc.getLoadedTextFromKey( 'Awp0ShowHelpAboutMessages.clientFramework' ), 'STRING', clientFrameworkVersion, [ clientFrameworkVersion ] );
            if( versionConstants?.dependencies ) {
                let clientViewerVersion = versionConstants.dependencies[ '@swf/ClientViewer' ];
                clientViewer = uwPropertySvc.createViewModelProperty( 'clientViewer', localeSvc.getLoadedTextFromKey( 'Awp0ShowHelpAboutMessages.clientViewer' ), 'STRING', clientViewerVersion, [ clientViewerVersion ] );
            }
        }
    }
    if( appCtxService.ctx.tcSessionData.logFile ) {
        sessionLog = uwPropertySvc.createViewModelProperty( 'sessionLog', localeSvc.getLoadedTextFromKey( 'Awp0ShowHelpAboutMessages.sessionLog' ), 'STRING', appCtxService.ctx.tcSessionData.logFile, [ appCtxService.ctx.tcSessionData.logFile ] );
    }
    if( solutionDef && solutionDef.copyrightText ) {
        copyrightText = solutionDef.copyrightText;
    }

    return {
        build: build,
        buildId: buildId,
        clientBuildTime: clientBuildTime,
        clientFramework: clientFramework,
        clientViewer: clientViewer,
        sessionLog: sessionLog,
        copyrightText: copyrightText
    };
};

export const getMoreDetails = ( ) => {
    return { lessDetails: false };
};

export const getLessDetails = (  ) => {
    return { lessDetails: true };
};

export default exports = {
    getMoreDetails,
    getLessDetails,
    getAboutProperties
};
