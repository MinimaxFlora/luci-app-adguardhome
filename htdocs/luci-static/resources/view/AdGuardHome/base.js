'use strict';
'require fs';
'require uci';
'require ui';
'require dom';
'require poll';
'require form';
'require view';
'require view.AdGuardHome.common as common';

var FILES = common.FILES;

/* ---------------------------------------------------------------------------
 * 页面数据采集
 * ------------------------------------------------------------------------- */

async function getCoreInfo() {
	var binpath = uci.get('AdGuardHome', 'AdGuardHome', 'binpath') || '/usr/bin/AdGuardHome';
	var configpath = uci.get('AdGuardHome', 'AdGuardHome', 'configpath') || '/etc/AdGuardHome.yaml';
	var httpport = uci.get('AdGuardHome', 'AdGuardHome', 'httpport') || '3000';
	var workdir = uci.get('AdGuardHome', 'AdGuardHome', 'workdir') || '/etc/AdGuardHome';
	var logfile = uci.get('AdGuardHome', 'AdGuardHome', 'logfile') || '';

	var missing = [];
	var configExists = await common.fileExists(configpath);
	if (!configExists)
		missing.push(_('no config'));

	var binExists = await common.fileExists(binpath);
	var version = '';

	if (!binExists) {
		missing.push(_('no core'));
	}
	else {
		var out = await common.getVersion(binpath);
		var m = out.match(/version\s+([^,\n]+)/);
		version = m ? m[1].trim() : '';
		if (version === '')
			version = _('core error');
	}

	var dnsPort = '?';
	if (configExists) {
		var cfg = await common.readFile(configpath);
		var dm = cfg.match(/^dns:\s*$/m);
		if (dm) {
			var pm = cfg.slice(dm.index).match(/^\s*port:\s*(\S+)/m);
			if (pm)
				dnsPort = pm[1];
		}
	}

	var gfw = await common.gfwState(configpath);
	var gfwSaved = uci.get('AdGuardHome', 'AdGuardHome', 'gfwmode') || '';
	var gfwMode = gfwSaved || gfw.mode;

	/* 下载加速：老配置没有 mirror 选项，按 update_mirror 反推 */
	var mirror = uci.get('AdGuardHome', 'AdGuardHome', 'mirror') || '';
	var um = uci.get('AdGuardHome', 'AdGuardHome', 'update_mirror') || '';
	if (!mirror) {
		if (!um)
			mirror = 'auto';
		else if (um === 'https://gh-proxy.com/')
			mirror = 'gh-proxy';
		else if (um === 'https://ghfast.top/')
			mirror = 'ghfast';
		else if (um === 'https://gh-proxy.net/')
			mirror = 'gh-proxy.net';
		else if (um === 'https://gh-proxy.tatalvpai.vip/')
			mirror = 'tatalvpai';
		else
			mirror = 'custom';
	}

	return {
		binpath: binpath,
		configpath: configpath,
		httpport: httpport,
		workdir: workdir,
		logfile: logfile,
		versionStr: (version ? version + ' ' : '') + missing.join(' '),
		binExists: binExists,
		configExists: configExists,
		dnsPort: dnsPort,
		gfw: gfw,
		gfwMode: gfwMode,
		mirror: mirror
	};
}

/* ---------------------------------------------------------------------------
 * “升级核心”组件
 * ------------------------------------------------------------------------- */

var UpdateCore = form.DummyValue.extend({
	renderWidget: function(section_id, option_index, cfgvalue) {
		var logPos = 0;
		var reverse = false;
		var pollFn = null;

		function stopPolling() {
			if (pollFn) {
				poll.remove(pollFn);
				pollFn = null;
			}
		}

		var updateBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'id': 'apply_update_button',
			'style': 'margin-right:10px'
		}, [ _('Update core version') ]);

		var forceBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'id': 'apply_forceupdate_button',
			'style': 'display:none'
		}, [ _('Force update') ]);

		var ta = E('textarea', {
			'id': 'cbid.logview.1.conf',
			'class': 'cbi-input-textarea',
			'style': 'width:100%;display:block',
			'rows': '5',
			'cols': '60',
			'readonly': 'readonly'
		});

		var reverseCb = E('input', {
			'type': 'checkbox',
			'id': 'reversetag',
			'style': 'vertical-align:middle;height:auto'
		});

		var logView = E('div', { 'id': 'logview', 'style': 'display:none' }, [
			reverseCb, _('reverse'), ta
		]);

		reverseCb.addEventListener('click', function() {
			ta.value = ta.value.split('\n').reverse().join('\n');
			reverse = !reverse;
		});

		function finish() {
			stopPolling();

			/* 更新可能在第一次轮询之前就结束，补读一次剩余日志，
			 * 否则进度框会是空的。 */
			return common.helper([ 'log-since', FILES.updateLog, String(logPos) ]).then(function(res) {
				var data = res.stdout || '';
				if (data) {
					logPos += new TextEncoder().encode(data).length;
					if (reverse)
						ta.value = data.split('\n').reverse().join('\n') + ta.value;
					else
						ta.value += data;
				}
			}).catch(function() {}).then(function() {
				updateBtn.disabled = false;
				return common.fileExists(FILES.updateFailed).then(function(failed) {
					updateBtn.textContent = failed ? _('Update failed') : _('Updated');
				});
			});
		}

		function pollCheck() {
			logView.style.display = 'block';
			stopPolling();

			pollFn = L.bind(function() {
				return common.helper([ 'log-since', FILES.updateLog, String(logPos) ]).then(function(res) {
					var data = res.stdout || '';
					if (data === '')
						return common.fileExists(FILES.updateRunning).then(function(running) {
							if (!running)
								return finish();
						});

					logPos += new TextEncoder().encode(data).length;

					if (reverse)
						ta.value = data.split('\n').reverse().join('\n') + ta.value;
					else
						ta.value += data;
				}).catch(function() {});
			}, this);

			poll.add(pollFn, 3);
		}

		function startUpdate(force) {
			logPos = 0;
			ta.value = '';
			updateBtn.disabled = true;
			updateBtn.textContent = _('Check...');
			forceBtn.style.display = 'inline';

			/* 后台启动，立即开始轮询：helper 里的 update-start 会 fork 出
			 * update_core.sh 并重定向到日志文件，这里不等它返回。 */
			common.helper([ 'update-start', force ? 'force' : '' ]).catch(function() {});
			pollCheck();
		}

		updateBtn.addEventListener('click', function() { startUpdate(false); });
		forceBtn.addEventListener('click', function() { startUpdate(true); });

		var nodes = [ updateBtn, forceBtn ];

		nodes.push(logView);

		/* 页面刷新时若仍有更新在跑（或上次失败留有标记），恢复进度显示 */
		Promise.all([
			common.fileExists(FILES.updateRunning),
			common.fileExists(FILES.updateFailed)
		]).then(function(res) {
			if (res[0] || res[1]) {
				updateBtn.disabled = true;
				updateBtn.textContent = _('Check...');
				forceBtn.style.display = 'inline';
				pollCheck();
			}
		});

		return E('div', {}, nodes);
	}
});

/* ---------------------------------------------------------------------------
 * “修改管理密码”组件
 * ------------------------------------------------------------------------- */

function loadScript(url) {
	return new Promise(function(resolve, reject) {
		var s = E('script', { 'src': url });
		s.addEventListener('load', resolve);
		s.addEventListener('error', reject);
		document.head.appendChild(s);
	});
}

var ChpassValue = form.Value.extend({
	/* 不回显 UCI 中残留的旧哈希，密码框始终从空白开始 */
	cfgvalue: function() {
		return '';
	},

	renderWidget: function(section_id, option_index, cfgvalue) {
		var self = this;
		var input = form.Value.prototype.renderWidget.apply(this, arguments);

		var btn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'type': 'button'
		}, [ _('Load culculate model') ]);

		btn.addEventListener('click', function(ev) {
			var b = ev.currentTarget;
			b.disabled = true;
			b.textContent = _('loading...');

			if (typeof window.TwinBcrypt === 'undefined') {
				return loadScript(L.resource('twin-bcrypt.min.js')).then(function() {
					b.textContent = _('Load culculate model');
					b.disabled = false;
				}).catch(function() {
					b.textContent = _('Load culculate model');
					b.disabled = false;
				});
			}

			var lv = self.getUIElement(section_id);
			var value = lv ? lv.getValue() : '';

			if (value !== '') {
				window.TwinBcrypt.hash(value, function(hash) {
					var el = self.getUIElement(section_id);
					if (el)
						el.setValue(hash);
					b.textContent = _('Please save/apply');
					b.disabled = false;
				});
			}
			else {
				b.textContent = _('is empty');
				b.disabled = false;
			}
		});

		return E('div', {}, [ input, E('div', { 'style': 'margin-top:8px' }, [ btn ]) ]);
	}
});

/* ---------------------------------------------------------------------------
 * 路径校验：只校验，不产生任何副作用
 * ------------------------------------------------------------------------- */

function pathNotDirValidator() {
	return function(section_id, value) {
		var self = this;

		/* 只校验，不删除任何东西。路径不存在是正常的（新建文件），
		 * 只有“已存在且是目录”才拦下来。 */
		return fs.stat(value).then(function(st) {
			return st;
		}, function() {
			return null;
		}).then(function(st) {
			if (st && st.type === 'directory') {
				var msg = _('Path is a directory:') + ' ' + value;
				ui.addNotification(null, E('p', [ msg ]), 'error');
				throw new Error(msg);
			}
			return form.Value.prototype.write.call(self, section_id, value);
		});
	};
}

function pathNotFileValidator() {
	return function(section_id, value) {
		var self = this;

		return fs.stat(value).then(function(st) {
			return st;
		}, function() {
			return null;
		}).then(function(st) {
			if (st && st.type === 'file') {
				var msg = _('Path is a file:') + ' ' + value;
				ui.addNotification(null, E('p', [ msg ]), 'error');
				throw new Error(msg);
			}
			return form.Value.prototype.write.call(self, section_id, String(value || '').replace(/\/$/, ''));
		});
	};
}

/* ---------------------------------------------------------------------------
 * 视图
 * ------------------------------------------------------------------------- */

var STYLE_ID = 'adguardhome-fix-style';
var FIX_CSS = [
	/* 多选下拉（MultiValue / DynamicList）与原生 select 外观保持一致 */
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown {',
	'  position: relative; display: flex; align-items: center; box-sizing: border-box;',
	'  width: 320px !important; height: 42px !important; min-height: 42px !important;',
	'  padding: 0 36px 0 12px !important; margin: 0;',
	'  border: 2px solid #000 !important; background: #fff !important; color: #000;',
	'  font-family: "JetBrains Mono", "Cascadia Mono", monospace; font-size: 14px;',
	'  background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'8\'%3E%3Cpath d=\'M0 0h12L6 8z\' fill=\'%23000000\'/%3E%3C/svg%3E") !important;',
	'  background-repeat: no-repeat !important; background-position: right 12px center !important;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > .open,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > .open,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > .open { display: none !important; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul { display: none; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown[open] > ul.dropdown,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown[open] > ul.dropdown,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown[open] > ul.dropdown {',
	'  display: block; position: absolute; top: 100%; left: -2px; right: -2px; z-index: 100;',
	'  margin: 0; padding: 0; list-style: none; background: #fff; border: 2px solid #000;',
	'  max-height: 260px; overflow: auto;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.dropdown > li,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.dropdown > li,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.dropdown > li {',
	'  display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 14px;',
	'  border-bottom: 1px solid #ddd; background: #fff; color: #000;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.dropdown > li > form,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.dropdown > li > form,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.dropdown > li > form { display: inline-flex; margin: 0; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview {',
	'  position: absolute; left: 12px; right: 36px; top: 0; bottom: 0; display: flex; align-items: center;',
	'  gap: 0; margin: 0; padding: 0; list-style: none; overflow: hidden; justify-content: flex-start;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview > li,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview > li,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview > li { display: none; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview > li[display],',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview > li[display],',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview > li[display] { display: none; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview > li[display="0"],',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview > li[display="0"],',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview > li[display="0"] {',
	'  display: inline-block; border: 0; background: none; padding: 0; margin: 0;',
	'  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
	'  font-size: 14px; vertical-align: middle;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown[more] > ul.preview::after,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown[more] > ul.preview::after,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown[more] > ul.preview::after { content: "…"; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview > li form,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview > li form,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview > li form { display: none; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > .more,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > .more,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > .more {',
	'  position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 14px; display: none;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.dropdown > li[unselectable],',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.dropdown > li[unselectable],',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.dropdown > li[unselectable] { display: none; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown.agh-full,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown.agh-full,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown.agh-full {',
	'  opacity: .55; pointer-events: none;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown[empty] > .more,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown[empty] > .more,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown[empty] > .more { display: none !important; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > ul.preview,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > ul.preview,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > ul.preview { display: none !important; }',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > .agh-sum,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > .agh-sum,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > .agh-sum {',
	'  position: absolute; left: 12px; right: 36px; top: 50%; transform: translateY(-50%);',
	'  font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;',
	'  pointer-events: none;',
	'}',
	'#cbi-AdGuardHome-AdGuardHome-upprotect .cbi-dropdown > .agh-sum.agh-empty,',
	'#cbi-AdGuardHome-AdGuardHome-backupfile .cbi-dropdown > .agh-sum.agh-empty,',
	'#cbi-AdGuardHome-AdGuardHome-crontab .cbi-dropdown > .agh-sum.agh-empty {',
	'  left: 0; right: 0; text-align: center; padding-left: 0;',
	'}'
].join('\n');

function injectFixStyle() {
	if (document.getElementById(STYLE_ID))
		return;
	document.head.appendChild(E('style', { 'id': STYLE_ID }, [ FIX_CSS ]));
}


/* 多选下拉的收起状态只显示一行摘要，避免长标签把框撑乱 */
function setupSummary(dd) {
	if (!dd || dd.querySelector('.agh-sum'))
		return;

	var cust = dd.querySelector('ul.dropdown > li[unselectable]');
	if (cust)
		cust.parentNode.removeChild(cust);

	var ph0 = dd.querySelector('li[placeholder]');
	var placeholderText = ph0 ? ph0.textContent.trim() : '';
	var dyn0 = dd.closest('.cbi-dynlist');
	var totalChoices = (dyn0 ? dyn0.querySelectorAll(':scope > .item').length : 0)
		+ dd.querySelectorAll('ul.dropdown > li[data-value]:not([unselectable])').length;
	var sum = E('span', { 'class': 'agh-sum' });
	dd.insertBefore(sum, dd.firstChild);

	function refresh() {
		sum.classList.remove('agh-empty');
		/* 先把占位文案记下来，再移除“自定义输入”和占位行；
		 * 已选项的 li 必须留在 DOM 里（只是 unselectable），删条目时控件靠它恢复可选。 */
		var ph = dd.querySelector('li[placeholder]');
		var phText = ph ? ph.textContent.trim() : placeholderText;
		var cust = dd.querySelectorAll('li[unselectable] > input[type="text"], li[placeholder]');

		for (var i = 0; i < cust.length; i++)
			cust[i].parentNode.removeChild(cust[i]);

		var dyn = dd.closest('.cbi-dynlist');

		if (dyn) {
			/* DynamicList：已选项在 .cbi-dynlist > .item 里，未选项还在下拉里 */
			var items = dyn.querySelectorAll(':scope > .item');
			var lis = dd.querySelectorAll('ul.dropdown > li[data-value]:not([unselectable])').length;

			if (lis > 0)
				totalChoices = items.length + lis;

			var total = totalChoices;

			if (total > 0 && items.length >= total) {
				/* 全部选完：框保留但禁用，避免布局跳动；删一条自动恢复 */
				sum.textContent = _('All selected');
				dd.classList.add('agh-full');
			}
			else {
				dd.classList.remove('agh-full');

				if (items.length === 0) {
					sum.textContent = phText || '--';
					sum.classList.add('agh-empty');
				}
				else if (items.length === 1) {
					var sp = items[0].querySelector('span');
					sum.textContent = sp ? sp.textContent.trim() : phText;
				}
				else {
					sum.textContent = _('Selected') + ' ' + items.length;
				}
			}

			return;
		}

		var sel = dd.querySelectorAll('ul.dropdown > li[selected]');
		var lis2 = dd.querySelectorAll('ul.dropdown > li[data-value]').length;

		if (lis2 > 0)
			totalChoices = sel.length + lis2;

		var total2 = totalChoices;

		if (sel.length === 0) {
			var more = dd.querySelector('.more');
			var moreText = (more && more.textContent !== '···') ? more.textContent : '';
			sum.textContent = phText || moreText || '--';
			sum.classList.add('agh-empty');
		}
		else if (total2 > 0 && sel.length >= total2) {
			sum.textContent = _('All selected');
		}
		else if (sel.length === 1) {
			sum.textContent = sel[0].textContent.trim();
		}
		else {
			sum.textContent = _('Selected') + ' ' + sel.length;
		}
	}

	dd.addEventListener('click', function() {
		window.setTimeout(refresh, 0);
	});

	if (dyn0) {
		dyn0.addEventListener('cbi-dynlist-change', function() {
			window.setTimeout(refresh, 0);
		});
	}

	refresh();
}

return view.extend({
	load: function() {
		injectFixStyle();
		return uci.load('AdGuardHome').then(function() {
			return getCoreInfo();
		});
	},


	render: function(info) {
		var m, s, o;

		m = new form.Map('AdGuardHome', _('AdGuard Home'),
			_('Free and open source, powerful network-wide ads & trackers blocking DNS server.'));

		/* ---- 状态横幅 ---- */
		var statusP = E('p', { 'id': 'AdGuardHome_status' }, E('em', _('Collecting data...')));

		function buildStatus(running, redirected) {
			if (running) {
				var url = window.location.protocol.toLowerCase() + '//' +
					window.location.hostname + ':' + info.httpport;

				return E([
					E('em', [ E('b', { 'style': 'color:green' }, 'AdGuardHome ' + _('RUNNING')) ]),
					E('em', [ ' ', E('b', { 'style': redirected ? 'color:green' : 'color:red' },
						redirected ? _('Redirected') : _('Not redirect')), ' ' ]),
					E('input', {
						'class': 'cbi-button cbi-button-reload',
						'type': 'button',
						'value': '  ' + _('Open Web Interface'),
						'click': function() { window.open(url); }
					})
				]);
			}

			return E([
				E('em', [ E('b', { 'style': 'color:red' }, 'AdGuardHome ' + _('NOT RUNNING')) ]),
				E('em', [ E('b', { 'style': 'color:red' }, _('Not redirect')) ])
			]);
		}

		poll.add(L.bind(function() {
			return common.isRunning().then(function(running) {
				if (!running)
					return buildStatus(false, false);

				return common.readFile(FILES.redirectFlag).then(function(flag) {
					return buildStatus(true, String(flag).trim() === '1');
				});
			}).then(function(node) {
				dom.content(statusP, node);
			}).catch(function() {
				dom.content(statusP, buildStatus(false, false));
			});
		}, this), 5);

		/* ---- 表单 ---- */
		s = m.section(form.NamedSection, 'AdGuardHome', 'AdGuardHome');
		s.tab('basic', _('Main Config'));
		s.tab('core', _('Core Config'));
		s.tab('other', _('Other Config'));

		/* 主要设置 */
		o = s.taboption('basic', form.Flag, 'enabled', _('Enable'));
		o.default = '0';
		o.rmempty = false;

		o = s.taboption('basic', form.Value, 'httpport', _('Browser management port'));
		o.placeholder = '3000';
		o.default = '3000';
		o.datatype = 'port';
		o.rmempty = false;

		o = s.taboption('basic', form.ListValue, 'core_version', _('Core Version'));
		o.value('latest', _('Latest Version'));
		o.value('beta', _('Beta Version'));
		o.default = 'latest';

		o = s.taboption('basic', UpdateCore, 'restart', _('Upgrade Core'));
		o.rmempty = true;
		o.write = function() {};
		o.remove = function() {};
		o.description = _('Current core version:') +
			'<strong><font id="updateversion" color="green">' + info.versionStr + '</font></strong>';

		o = s.taboption('basic', form.ListValue, 'redirect', _('Redirect mode'));
		o.value('none', _('none'));
		o.value('dnsmasq-upstream', _('Run as dnsmasq upstream server'));
		o.value('redirect', _('Redirect 53 port to AdGuardHome'));
		o.value('exchange', _('Use port 53 replace dnsmasq'));
		o.default = 'none';
		o.rmempty = true;

		o = s.taboption('basic', ChpassValue, 'hashpass', _('Change management password'),
			_('Enter the new password, click "Load culculate model" then "Culculate", finally save/apply'));
		o.default = '';
		o.datatype = 'string';
		o.rmempty = true;

		o = s.taboption('basic', form.Flag, 'waitonboot', _('Start up only when the network is normal'));
		o.default = '1';
		o.rmempty = false;

		/* 内核设置 */
		o = s.taboption('core', form.Value, 'binpath', _('Bin Path'),
			_('AdGuardHome Bin path if no bin will auto download'));
		o.default = '/usr/bin/AdGuardHome';
		o.datatype = 'string';
		o.rmempty = false;
		o.write = pathNotDirValidator();

		o = s.taboption('core', form.ListValue, 'upxflag', _('use upx to compress bin after download'),
			_('bin use less space,but may have compatibility issues'));
		o.value('', _('none'));
		o.value('-1', _('compress faster'));
		o.value('-9', _('compress better'));
		o.value('--best', _('compress best(can be slow for big files)'));
		o.value('--brute', _('try all available compression methods & filters [slow]'));
		o.value('--ultra-brute', _('try even more compression variants [very slow]'));
		o.default = '';
		o.rmempty = true;

		o = s.taboption('core', form.Value, 'configpath', _('Config Path'), _('AdGuardHome config path'));
		o.default = '/etc/AdGuardHome.yaml';
		o.datatype = 'string';
		o.rmempty = false;
		o.write = pathNotDirValidator();

		o = s.taboption('core', form.Value, 'workdir', _('Work dir'),
			_('AdGuardHome work dir include rules,audit log and database'));
		o.default = '/etc/AdGuardHome';
		o.datatype = 'string';
		o.rmempty = false;
		o.write = pathNotFileValidator();

		o = s.taboption('core', form.Value, 'logfile', _('Runtime log file'),
			_('AdGuardHome runtime log file; \'syslog\' writes to system log; empty disables logging'));
		o.datatype = 'string';
		o.rmempty = true;
		o.write = pathNotDirValidator();

		o = s.taboption('core', form.Flag, 'verbose', _('Verbose log'));
		o.default = '0';
		o.rmempty = true;

		/* 下载加速：选择一个固定加速站，或自定义前缀列表。
		 * 实际生效的仍是 update_mirror（脚本读它；为空表示直连 + 内置加速站）。 */
		o = s.taboption('core', form.ListValue, 'mirror', _('Download acceleration'),
			_('Preferred mirror first, then fall back to the built-in ones'));
		o.value('auto', _('Auto (built-in mirrors)'));
		o.value('gh-proxy', 'gh-proxy.com');
		o.value('ghfast', 'ghfast.top');
		o.value('gh-proxy.net', 'gh-proxy.net');
		o.value('tatalvpai', 'gh-proxy.tatalvpai.vip');
		o.value('custom', _('Custom'));
		o.default = info.mirror;
		o.rmempty = false;

		o = s.taboption('core', form.Value, 'update_mirror', _('Custom mirror prefixes'),
			_('Space separated URL prefixes, e.g. https://gh-proxy.com/'));
		o.placeholder = 'https://gh-proxy.com/ https://ghfast.top/';
		o.datatype = 'string';
		o.rmempty = true;
		o.depends('mirror', 'custom');

		/* 其它设置 */
		o = s.taboption('other', form.DynamicList, 'upprotect', _('Keep files when system upgrade'));
		o.value('$binpath', _('core bin'));
		o.value('$configpath', _('config file'));
		o.value('$logfile', _('log file'));
		o.value('$workdir/data/sessions.db', _('sessions.db'));
		o.value('$workdir/data/stats.db', _('stats.db'));
		o.value('$workdir/data/querylog.json', _('querylog.json'));
		o.value('$workdir/data/filters', _('filters'));
		o.rmempty = true;

		var backupfile = s.taboption('other', form.DynamicList, 'backupfile',
			_('Backup workdir files when shutdown'), _('Will be restore when workdir/data is empty'));
		backupfile.value('filters', 'filters');
		backupfile.value('stats.db', 'stats.db');
		backupfile.value('querylog.json', 'querylog.json');
		backupfile.value('sessions.db', 'sessions.db');

		var backupwdpath = s.taboption('other', form.Value, 'backupwdpath', _('Backup workdir path'));
		backupwdpath.default = '/etc/AdGuardHome';
		backupwdpath.datatype = 'string';
		backupwdpath.rmempty = false;
		backupwdpath.write = pathNotFileValidator();

		[ 'filters', 'stats.db', 'querylog.json', 'sessions.db' ].forEach(function(name) {
			backupwdpath.depends('backupfile', name);
		});

		fs.list(info.workdir + '/data').then(function(entries) {
			for (var i = 0; i < entries.length; i++) {
				var name = entries[i].name;
				if ([ 'filters', 'stats.db', 'querylog.json', 'sessions.db' ].indexOf(name) >= 0)
					continue;
				backupfile.value(name, name);
				backupwdpath.depends('backupfile', name);
			}
		}).catch(function() {});

		o = s.taboption('other', form.DynamicList, 'crontab', _('Crontab task'),
			_('Please change time and args in crontab'));
		o.value('autohost', _('Auto update ipv6 hosts and restart AdGuardHome'));
		o.value('autogfw', _('Auto update gfwlist and restart AdGuardHome'));
		o.value('autogfwipset', _('Auto update ipset list and restart AdGuardHome'));

		/* ---- GFW 列表：一个模式选择 + 状态 + 一个同步按钮 ---- */
		var gfwDesc = _('Currently active:') + ' ';
		if (info.gfw.mode === 'upstream')
			gfwDesc += _('Upstream DNS split') + ' (' + info.gfw.rules + ' ' + _('rules') + ')';
		else if (info.gfw.mode === 'ipset')
			gfwDesc += _('IPSET split') + ' (' + info.gfw.rules + ' ' + _('rules') + ')';
		else
			gfwDesc += _('none');

		o = s.taboption('other', form.ListValue, 'gfwmode', _('GFW list mode'), gfwDesc);
		o.value('none', _('none'));
		o.value('upstream', _('Upstream DNS split'));
		o.value('ipset', _('IPSET split'));
		o.default = info.gfwMode || 'none';
		o.rmempty = false;

		o = s.taboption('other', form.Value, 'gfwupstream', _('Gfwlist upstream dns server'),
			_('Only used in Upstream DNS split mode'));
		o.default = 'tcp://208.67.220.220:5353';
		o.datatype = 'string';
		o.rmempty = true;
		o.depends('gfwmode', 'upstream');

		o = s.taboption('other', form.Button, 'gfwsync', _('Apply GFW list now'),
			_('Runs in background using the saved mode; list refresh needs network access'));
		o.inputtitle = _('Sync');
		o.write = function() {};
		o.remove = function() {};
		o.onclick = function(ev) {
			ev.preventDefault();
			var btn = ev.currentTarget;
			btn.disabled = true;
			btn.textContent = _('Syncing...');

			common.helper([ 'gfw-sync' ]).catch(function() {});
			window.setTimeout(function() { location.reload(); }, 2500);
			return false;
		};

		return m.render().then(function(node) {
			/* 状态横幅放在标题/说明之后、表单之前 */
			var wrap = E('div', {}, [].concat(node));

			Array.prototype.forEach.call(wrap.querySelectorAll('.cbi-dropdown'), function(dd) {
				setupSummary(dd);
			});
			var status = E('fieldset', { 'class': 'cbi-section' }, statusP);
			var first = wrap.querySelector('.cbi-section');

			if (first)
				first.parentNode.insertBefore(status, first);
			else
				wrap.appendChild(status);

			return wrap;
		});
	},

});
