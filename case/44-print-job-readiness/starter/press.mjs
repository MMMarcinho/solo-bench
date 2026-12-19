const [mode,source]=process.argv.slice(2);
if(mode==='sketch'&&source)console.log(JSON.stringify({source}));
else { console.error('Not implemented'); process.exitCode=1; }
