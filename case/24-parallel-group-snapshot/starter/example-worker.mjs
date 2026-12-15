const [label,json]=process.argv.slice(2);
const args=JSON.parse(json);
console.log(JSON.stringify(label+':'+args.join(',')));
