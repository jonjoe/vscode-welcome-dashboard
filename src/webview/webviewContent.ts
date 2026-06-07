import * as vscode from 'vscode';
import * as path from 'path';
import { homedir } from 'os';

import {
    Project,
    Group,
    getRemoteType,
    ProjectRemoteType,
    DashboardInfos,
    GitStats,
} from '../models';
import { FITTY_OPTIONS, INBUILT_COLOR_DEFAULTS, REMOTE_REGEX } from '../constants';
import * as Icons from './webviewIcons';

const HOME = homedir();

function tildifyPath(p: string): string {
    if (!p) return p;
    if (HOME && (p === HOME || p.startsWith(HOME + path.sep))) {
        return '~' + p.slice(HOME.length);
    }
    return p;
}

function escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    } as Record<string, string>)[c]);
}

export function getSidebarContent() {
    return `
<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
    </head>
    <body>
        <p>If you are reading this, you have placed the Project Dashboard sidebar view into another sidebar container. 
        This view is not intended to be visible. Instead, it is simply a shortcut for opening the main Project Dashboard.</p>

        <p>If you moved the sidebar view unintentionally and want to restore the original (intended) state, 
        please drag and drop this panel onto the sidebar.</p>

        <p>If you encounter any problems or think this behaviour is misleading, 
        <a href="https://github.com/Kruemelkatze/vscode-dashboard/issues">please let me know.</a></p>

    </body>
    </html>
`;
}

export function getDashboardContent(
    context: vscode.ExtensionContext,
    webview: vscode.Webview,
    groups: Group[],
    infos: DashboardInfos
): string {
    var stylesPath = getMediaResource(context, webview, 'styles.css');
    var fittyPath = getMediaResource(context, webview, 'fitty.min.js');
    var dragulaPath = getMediaResource(context, webview, 'dragula.min.js');
    var autoScrollerPath = getMediaResource(context, webview, 'dom-autoscroller.min.js');

    var projectScriptsPath = getMediaResource(
        context,
        webview,
        'webviewProjectScripts.js'
    );
    var dndScriptsPath = getMediaResource(
        context,
        webview,
        'webviewDnDScripts.js'
    );
    var filterScriptsPath = getMediaResource(
        context,
        webview,
        'webviewFilterScripts.js'
    );

    var customCss = infos.config.get('customCss') || '';

    return `
<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta
            http-equiv="Content-Security-Policy"
            content="default-src 'none'; img-src * data:; script-src ${webview.cspSource
        } 'unsafe-inline'; style-src ${webview.cspSource} 'unsafe-inline';"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="stylesheet" type="text/css" href="${stylesPath}">
        <style>${colorDefaults()}</style>
        <style>
            /* Custom CSS from configuration */
            ${customCss}
        </style>
        <title>Dashboard</title>
        ${getCustomStyle(infos.config)}
    </head>
    <body class="preload ${!groups.length ? 'dashboard-empty' : ''}">
        <div class="filter-wrapper">
            <span class="search-icon"/>${Icons.search}</span><input type="search" id="filter" aria-label="Filter Projects"><span id="clear" class="clear-search-icon"/>${Icons.remove}</span>
        </div>
        ${getRecentsSection(infos)}
        <div class="">
            <div class="groups-wrapper ${!infos.config.displayProjectPath ? 'hide-project-path' : ''
        }">
        ${groups.length
            ? groups
                .map((group) => getGroupSection(group, groups.length, infos))
                .join('\n')
            : (infos.otherStorageHasData ? getImportDiv() : getNoProjectsDiv())
        }
        
            </div>

            ${infos.config.showAddGroupButtonTile ? getTempGroupSection(groups.length) : ''}
        </div>

        ${getProjectContextMenu()}
        ${getGroupContextMenu()}
    </body>

    <script src="${fittyPath}"></script>
    <script src="${dragulaPath}"></script>
    <script src="${autoScrollerPath}"></script>
    <script src="${projectScriptsPath}"></script>
    <script src="${dndScriptsPath}"></script>
    <script src="${filterScriptsPath}"></script>

    <script>
        (function() {
            // Fitty disabled — tiles are fixed-width with ellipsis on the name,
            // we want consistent sizing not auto-resize per-tile. CSS controls the size.

            window.vscode = acquireVsCodeApi();

            // Recents chip click handler — separate from the project tile
            // event chain because chips are outside the groups DOM.
            document.addEventListener('click', function(e) {
                var chip = e.target.closest && e.target.closest('.recent-chip');
                if (!chip) return;
                var p = chip.getAttribute('data-path');
                if (p) {
                    window.vscode.postMessage({ type: 'open-recent', path: p });
                }
            });

            window.onload = () => {
                initProjects();
                initDnD();
                initFiltering(${infos.config.searchIsActiveByDefault});
            }
        })();
    </script>


</html>`;
}

function getGroupSection(
    group: Group,
    totalGroupCount: number,
    infos: DashboardInfos
) {
    // Apply changes to HTML here also to getTempGroupSection

    var showAddProjectButton = infos.config.showAddProjectButtonTile;

    return `
<div class="group ${group.collapsed ? 'collapsed' : ''} ${group.projects.length === 0 ? 'no-projects' : ''
        }" data-group-id="${group.id}">
    <div class="group-title">
        <span class="group-title-text" data-action="collapse" data-drag-group>
            <span class="collapse-icon" title="Open/Collapse Group">${Icons.collapse
        }</span>
            ${group.groupName || 'Unnamed Group'}
        </span>
        <div class="group-actions right">
            <span data-action="add" title="Add Project">${Icons.add}</span>
            <span data-action="edit" title="Edit Group">${Icons.edit}</span>
            <span data-action="remove" title="Remove Group">${Icons.remove
        }</span>
        </div>
    </div>
    <div class="group-list">
        <div class="drop-signal"></div>
        ${group.projects.map((p) => getProjectDiv(p, infos)).join('\n')}
        ${showAddProjectButton ? getAddProjectDiv(group.id) : ''}
    </div>       
</div>`;
}

function getTempGroupSection(totalGroupCount: number) {
    return `
<div class="group" id="tempGroup">
    <div class="group-title" data-action="add-group">
        <span>${Icons.add} New Group</span>
    </div>
    <div class="group-list">
        <div class="drop-signal"></div>
    </div>       
</div>     
    </div>       
</div>`;
}

function getProjectDiv(project: Project, infos: DashboardInfos) {
    var borderStyle = `background: ${project.color};`;
    var remoteType = getRemoteType(project);
    var trimmedPath = (project.path || '').replace(REMOTE_REGEX, '');
    var displayPath = tildifyPath(trimmedPath);
    var lowerName = (project.name || '').toLowerCase();
    var description = (project.description || '').trim();

    var isRemote = remoteType !== ProjectRemoteType.None;
    var remoteExError = isRemote && !infos.relevantExtensionsInstalls.remoteSSH;

    var stats = infos.gitStats?.[project.id];
    var sparklineSvg = renderSparkline(stats?.sparkline, project.color);
    var statsRow = stats ? renderStatsRow(stats) : '';

    return `
<div class="project-container">
    <div class="project" data-id="${project.id}" data-name="${lowerName}"${isRemote ? 'data-is-remote' : ''
        }>
        <div class="project-border" style="${borderStyle}"></div>
        ${sparklineSvg}
        <div class="project-actions-wrapper">
            <div class="project-actions">
                <span data-action="color" title="Edit Color">${Icons.palette
        }</span>
                <span data-action="edit" title="Edit Project">${Icons.edit
        }</span>
                <span data-action="remove" title="Remove Project">${Icons.remove
        }</span>
            </div>
        </div>
        <div class="fitty-container">
            <h2 class="project-header">
                ${project.name}
            </h2>
        </div>
        ${description
            ? `<div class="project-description-wrap"><p class="project-description" title="${escapeHtml(description)}">${escapeHtml(description)}</p></div>`
            : ''}
        <p class="project-path-info">
            ${isRemote
            ? `<span class="remote-icon ${remoteExError ? 'error-icon' : ''
            }" title="${remoteExError
                ? 'Remote Development extension is not installed'
                : 'Remote Project'
            }">${Icons.remote}</span>`
            : ''
        }
            ${project.isGitRepo
            ? `<span class="git-icon" title="Git Repository">${Icons.gitSvg}</span>`
            : ''
        }
            <span class="project-path" title="${trimmedPath}">
                <span class="path-text">
                    ${displayPath}
                </span>
            </span>
        </p>
        ${statsRow}
    </div>
</div>`;
}

function getNoProjectsDiv() {
    return `
<div class="project-container">
    <div class="project no-projects" data-action="add-project" data-nodrag>
        No projects have been added yet.
        <br/>
        Click here to add one.
    </div>
</div>`;
}

function getImportDiv() {
    return `
<div class="project-container">
    <div class="project no-projects import-data" data-action="import-from-other-storage" data-nodrag>
        Your dashboard is empty, but there are projects in your other storage. 
        <br/>
        This can happen if the storage option has been changed on a different device that is synced via Settings Sync.
        <p>Click here to import.</p>
    </div>
</div>`;
}

function getAddProjectDiv(groupId: string) {
    return `
<span class="project-container slim last" data-nodrag>
    <div class="project add-project" data-action="add-project" data-group-id="${groupId}">
        <h2 class="add-project-header">
            +
        </h2>
    </div>
</span>`;
}

function getProjectContextMenu() {
    return `
<div id="projectContextMenu" class="custom-context-menu">
    <div class="custom-context-menu-item" data-action="open">
        Open Project
    </div>
    <div class="custom-context-menu-item" data-action="open-new-window">
        Open Project In New Window
    </div>
    <div class="custom-context-menu-item not-remote" data-action="open-add-to-workspace">
        Add To Workspace
    </div>

    <div class="custom-context-menu-separator"></div>
    
    <div class="custom-context-menu-item" data-action="color">
        Edit Color
    </div>
    <div class="custom-context-menu-item" data-action="edit">
        Edit Project
    </div>
    <div class="custom-context-menu-item" data-action="remove">
        Remove Project
    </div>
</div>
`;
}

function getGroupContextMenu() {
    return `
<div id="groupContextMenu" class="custom-context-menu">   
    <div class="custom-context-menu-item" data-action="add">
        Add Project
    </div>
    <div class="custom-context-menu-item" data-action="edit">
        Edit Group
    </div>
    <div class="custom-context-menu-item" data-action="remove">
        Remove Group
    </div>
</div>
`;
}

function colorDefaults() {
    var colors = INBUILT_COLOR_DEFAULTS
        .map(color => `${color.name}: ${color.defaultValue};`)
        .join('\n');

    return `html { \n${colors}\n}`;
}

function getCustomStyle(config: vscode.WorkspaceConfiguration) {
    var {
        customProjectCardBackground,
        customProjectNameColor,
        customProjectPathColor,
        projectTileWidth,
    } = config;

    // Nested Template Strings, hooray! \o/
    return `
<style>
    :root {
        ${customProjectCardBackground && customProjectCardBackground.trim()
            ? `--dashboard-project-card-bg: ${customProjectCardBackground};`
            : ''
        }
        ${customProjectNameColor && customProjectNameColor.trim()
            ? `--dashboard-foreground: ${customProjectNameColor};`
            : ''
        }
        ${customProjectPathColor && customProjectPathColor.trim()
            ? `--dashboard-path: ${customProjectPathColor};`
            : ''
        }
        ${projectTileWidth && !isNaN(+projectTileWidth)
            ? `--column-width: ${projectTileWidth}px;`
            : ''
        }
    }
</style>`;
}

function getMediaResource(
    context: vscode.ExtensionContext,
    webview: vscode.Webview,
    name: string
) {
    let resource = vscode.Uri.file(
        path.join(context.extensionPath, 'media', name)
    );
    resource = webview.asWebviewUri(resource);

    return resource;
}

// Render a faint background bar-sparkline of commit history for one tile.
// `bins` comes from the extension side (12 weekly counts, oldest -> newest).
// Returns empty string if there's nothing to show.
// Stats row for git-backed projects: branch · commits (in sparkline window)
// · dirty file count. The dirty count is suppressed when 0; an amber dot
// appears next to it when > 0 as a quiet "you have unsaved work here" signal.
function renderStatsRow(stats: GitStats): string {
    const parts: string[] = [];
    if (stats.branch) {
        parts.push(`<span class="stat stat-branch" title="Current branch">${escapeHtml(stats.branch)}</span>`);
    }
    if (stats.commits > 0) {
        parts.push(`<span class="stat stat-commits" title="${stats.commits} commits in the last 12 weeks">${stats.commits}c</span>`);
    }
    if (stats.dirty > 0) {
        parts.push(`<span class="stat stat-dirty" title="${stats.dirty} uncommitted file${stats.dirty === 1 ? '' : 's'}"><span class="stat-dot"></span>${stats.dirty}</span>`);
    }
    if (!parts.length) return '';
    return `<p class="project-stats">${parts.join('<span class="stat-sep">·</span>')}</p>`;
}

function getRecentsSection(infos: DashboardInfos): string {
    const recents = infos.recents || [];
    if (!recents.length) return '';
    const chips = recents.map(r => {
        const tildified = tildifyPath(r.path);
        return `<div class="recent-chip" data-action="open-recent" data-path="${escapeHtml(r.path)}" data-nodrag title="${escapeHtml(tildified)}">
    <span class="recent-chip-name">${escapeHtml(r.name)}</span>
    <span class="recent-chip-path">${escapeHtml(tildified)}</span>
</div>`;
    }).join('\n');
    return `
<section class="recents-section">
    <div class="recents-title">Recent</div>
    <div class="recents-list">
        ${chips}
    </div>
</section>`;
}

function renderSparkline(bins: number[] | undefined, color: string): string {
    if (!bins || !bins.length) return '';
    const max = Math.max(...bins);
    if (max <= 0) return '';
    const w = 100;
    const h = 30;
    const gap = 1.4;                // visual breathing between bars
    const barW = w / bins.length - gap;
    const baselineH = 1.2;          // empty bins still show a thin floor — reads as a chart, not random blocks
    const bars = bins.map((b, i) => {
        const dataH = (b / max) * (h - baselineH);
        const barH = dataH + baselineH;
        const x = i * (barW + gap);
        const y = h - barH;
        const opacityAttr = b > 0 ? '' : ' opacity="0.35"';
        return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${barH.toFixed(2)}" rx="0.6" style="fill: ${color};"${opacityAttr}/>`;
    }).join('');
    return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${bars}</svg>`;
}
