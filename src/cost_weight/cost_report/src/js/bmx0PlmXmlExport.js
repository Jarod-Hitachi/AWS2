/**
 * @module js/bmx0PlmXmlExport
 */
import soa from 'soa/kernel/soaService';
import dm from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import JSZip from 'jszip';
import {parseCostingXml} from 'js/bmx0CostingXml';
const MODE = 'P99_TM_BOM_Costing_Export';
function checked(response) {
    const data = response && (response.ServiceData || response.serviceData || response);
    if (data && data.partialErrors && data.partialErrors.length) {
        throw new Error(data.partialErrors.flatMap(e => (e.errorValues || []).map(v => v.message)).join('; ') || 'PLMXML service returned partial errors.');
    }
    return response;
}
export async function exportCosting(records, revisionRuleUid) {
    const result = checked(await soa.post('GlobalMultiSite-2007-06-ImportExport', 'getTransferModes', {inputs: {scope: 'EXPORT', schemaFormat: 'PLMXML'}}));
    const candidates = result.transferModeObjects || [];
    checked(await dm.getProperties(candidates.map(o => o.uid), ['object_name']));
    const modes = candidates.map(o => cdm.getObject(o.uid) || o).filter(o => o.props && o.props.object_name && o.props.object_name.dbValues[0] === MODE);
    if (modes.length !== 1) { throw new Error('Expected exactly one accessible Export transfer mode named ' + MODE + '.'); }
    const revisionUids = Array.from(new Set(Array.from(records.values()).map(r => r.revisionUid)));
    if (!revisionRuleUid || revisionRuleUid === 'AAAAAAAAAAAAAA') { throw new Error('The configured BOM revision rule could not be determined.'); }
    // Export the exact configured revisions, not a newly configured BOMWindow.
    const response = checked(await soa.post('GlobalMultiSite-2010-04-ImportExport', 'exportObjectsToPLMXML', {
        exportObjects: revisionUids.map(uid => ({uid, type: 'unknownType'})), transfermode: {uid: modes[0].uid, type: 'TransferMode'},
        revRule: {uid: revisionRuleUid, type: 'RevisionRule'}, languages: [], xmlFileName: 'BOM_Costing.xml',
        sessionOptions: [{name: 'pdiIOR', value: ''}, {name: 'soaIOR', value: ''}, {name: 'packResult', value: 'false'},
            {name: 'PIE_Export_ImanFile_Tickets', value: 'false'}]
    }));
    const ticket = response.xmlFileTicket && response.xmlFileTicket.ticket;
    if (!ticket) { throw new Error('PLMXML export completed without a downloadable XML ticket.'); }
    const url = new URL('fms/fmsdownload/', document.baseURI);
    url.searchParams.set('ticket', ticket);
    const download = await fetch(url.toString(), {credentials: 'same-origin'});
    if (!download.ok) { throw new Error('PLMXML download failed with HTTP ' + download.status + '.'); }
    const bytes = new Uint8Array(await download.arrayBuffer());
    let text;
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
        const zip = await JSZip.loadAsync(bytes);
        const files = Object.values(zip.files).filter(file => !file.dir && /\.(xml|plmxml)$/i.test(file.name));
        if (files.length !== 1) { throw new Error('PLMXML archive must contain exactly one XML document.'); }
        text = await files[0].async('string');
    } else {
        const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
        text = new TextDecoder(encoding, {fatal: true}).decode(bytes);
    }
    const revisions = parseCostingXml(text);
    for (const uid of revisionUids) { if (!revisions.has(uid)) { throw new Error('Configured revision is absent from the transfer-mode export: ' + uid); } }
    return revisions;
}
export default {exportCosting};
