// Compagnies aériennes : noms réels, couleurs approchées, motifs de dérive dessinés pour le jeu (aucun logo officiel).
// nom | pays | fuselage | ventre | dérive | accents | titre | motif | couleur de dérive prolongée sur le fuselage
const C=`
Air France|FR|fff|fff|fff|002157,e1000f|002157|B|0
Air Austral|RE|fff|fff|00a3ad|8dc63f,f7a600|00707a|F|1
Air Caraïbes|FR|fff|fff|00a1de|ffd200,e4002b|0064a8|V|1
Corsair|FR|fff|fff|0a2a5e|19b5c9|0a2a5e|V|1
French bee|FR|fff|fff|00a9e0|1d3c78,ffffff|1d3c78|O|1
Transavia France|FR|fff|fff|00d66c|ffffff|00b85c|D|1
Air Tahiti Nui|PF|fff|e8f3f7|0093b2|ffffff,d5006d|005d7a|F|1
Air Corsica|FR|fff|fff|fff|1b3a6b,b0b7bd|1b3a6b|O|0
Air Calédonie International|NC|fff|fff|e6007e|ffcd00,00a3e0|1c1c4c|F|1
La Compagnie|FR|fff|dfe7ee|0a2d50|7fb2d9|0a2d50|P|1
UTA|FR|fff|fff|00539b|78be20|00539b|P|0
Air Inter|FR|fff|fff|fff|d71920,003a8c|003a8c|B|0
Aigle Azur|FR|fff|fff|0057a8|ffffff|0057a8|O|1
Air Tahiti|PF|fff|fff|e4002b|ffffff,ffc72c|c8102e|F|0
Lufthansa|DE|fff|fff|05164d|ffffff|05164d|C|0
Condor|DE|fff|fff|ffb81c|ffffff|333333|B|0
Eurowings|DE|fff|fff|97014d|00aec7|97014d|D|1
British Airways|GB|fff|0a2a5c|0a2a5c|e4002b,ffffff|0a2a5c|V|0
Virgin Atlantic|GB|f4f4f6|d9dade|c8102e|8a1538|5b2a86|P|0
easyJet|GB|fff|fff|ff6600|ffffff|ff6600|P|1
Jet2|GB|e3e6ea|c9cdd3|d50032|ffffff|d50032|D|1
KLM|NL|00a1e4|e9edf0|fff|00a1e4|ffffff|R|0
Transavia|NL|fff|fff|00d66c|ffffff|00b85c|D|1
Iberia|ES|fff|fff|fff|d7192d,ffb81c|d7192d|D|0
Vueling|ES|fff|fff|ffcc00|888b8d|666666|M|0
Air Europa|ES|fff|fff|0b3a84|5cc3e8|0b3a84|O|1
Volotea|ES|fff|fff|fff|c8102e,333333|c8102e|M|0
TAP Air Portugal|PT|fff|fff|00a651|e2231a,ffffff|00693e|D|0
ITA Airways|IT|0a4ea2|fff|0a4ea2|009246,ce2b37|ffffff|T|1
Alitalia|IT|fff|e8ebe8|006643|ce2b37|006643|D|1
SWISS|CH|fff|fff|e2001a|ffffff|e2001a|X|0
Edelweiss Air|CH|fff|fff|d2001e|ffffff,ffd200|d2001e|F|1
Austrian Airlines|AT|fff|fff|e2001a|ffffff|e2001a|H|0
Brussels Airlines|BE|fff|fff|0a1f44|e4002b|0a1f44|G|0
Sabena|BE|fff|fff|fff|0065bd|0065bd|C|0
Aer Lingus|IE|fff|fff|006272|76b82a|006272|L|0
Ryanair|IE|fff|fff|073590|f1c933|073590|O|1
SAS|SE|d9dde2|c9ced4|00005e|ffffff|00005e|P|1
Norwegian|NO|fff|fff|fff|d81939|d81939|P|0
Finnair|FI|fff|fff|fff|0b1560|0b1560|B|0
Icelandair|IS|fff|fff|001b71|ffcd00|001b71|V|0
PLAY|IS|e2001a|e2001a|e2001a|ffffff|ffffff|P|1
LOT Polish Airlines|PL|fff|e3e7eb|11397e|ffffff|11397e|C|0
Wizz Air|HU|fff|c6007e|c6007e|06038d|c6007e|D|1
Czech Airlines|CZ|fff|fff|fff|d7141a,11457e|11457e|D|0
Aegean Airlines|GR|fff|fff|0b2545|5b9bd5,ffffff|0b2545|O|0
Olympic Air|GR|fff|fff|00247d|ffd200,e4002b|00247d|C|0
Turkish Airlines|TR|fff|e6e9ec|c8102e|ffffff|1f3a6e|C|0
Pegasus|TR|fff|fff|ffc20e|e4002b|e4002b|D|1
SunExpress|TR|fff|fff|0072bc|ffb81c|0072bc|S|1
TAROM|RO|fff|fff|002f6c|ffffff|002f6c|O|0
Air Serbia|RS|fff|fff|0c2340|c6363c|0c2340|D|1
Croatia Airlines|HR|fff|fff|fff|0c4da2,d8222a|0c4da2|M|0
airBaltic|LV|fff|c4d600|c4d600|ffffff|2f5d1e|P|1
Air Malta|MT|fff|fff|0a2463|e4002b|0a2463|X|0
Luxair|LU|fff|fff|fff|00a3e0,0a2d5e|0a2d5e|D|0
Cargolux|LU|fff|fff|fff|d2232a,2a5caa|d2232a|M|0
Aeroflot|RU|d5dbe1|1b4f9c|1b4f9c|ffffff,d52b1e|1b4f9c|T|0
S7 Airlines|RU|bfd730|bfd730|bfd730|ffffff|c8102e|C|1
Ukraine International|UA|fff|fff|00539f|ffd500|00539f|V|1
Emirates|AE|fff|fff|fff|c8102e,007a3d,1a1a1a|c79a3b|E4|0
Etihad Airways|AE|ece5d8|e2d7c3|c9a869|8b6f3f,b88b4a|7a5c2e|M|1
flydubai|AE|fff|fff|0067b1|f58220|0067b1|V|0
Air Arabia|AE|fff|fff|c8102e|ffffff|c8102e|O|1
Qatar Airways|QA|e6e8eb|d5d8dc|7a7f87|5c0632|5c0632|O|0
Saudia|SA|f3efe6|e6dfd0|006c35|c9a45c|006c35|P|1
flynas|SA|fff|fff|00a19a|005f5b|00a19a|V|1
Kuwait Airways|KW|fff|fff|0072ce|ffffff|0072ce|O|0
Gulf Air|BH|fff|c9b037|b9975b|ffffff|7a5c2e|O|1
Oman Air|OM|fff|fff|00778b|c5a572|00778b|V|0
Middle East Airlines|LB|fff|fff|fff|007a3d,c8102e|00613a|L|0
Royal Jordanian|JO|2b2b30|1d1d21|2b2b30|c9a45c|c9a45c|P|0
El Al|IL|fff|fff|fff|0038a8|0038a8|T|0
Iran Air|IR|fff|fff|fff|00539b|00539b|C|0
EgyptAir|EG|fff|fff|0a2a66|c9a227|0a2a66|C|0
Royal Air Maroc|MA|fff|fff|fff|c1272d,006233|c1272d|E|0
Air Algérie|DZ|fff|fff|fff|d21034|d21034|O|0
Tunisair|TN|fff|fff|fff|e70013|e70013|O|0
Ethiopian Airlines|ET|fff|fff|fff|078930,fcdd09,da121a|006b3f|B|0
Kenya Airways|KE|fff|fff|fff|c8102e,1a1a1a|c8102e|P|0
South African Airways|ZA|fff|fff|002395|de3831,ffb612,007a4d|002395|D|0
Air Mauritius|MU|fff|fff|fff|c8102e,0a2a66|c8102e|O|0
Air Madagascar|MG|fff|fff|fff|c8102e,00843d|c8102e|F|0
Air Seychelles|SC|fff|fff|00843d|003da5,e4002b|003da5|O|0
RwandAir|RW|fff|fff|00539b|ffd200,00a651|00539b|S|0
Air Sénégal|SN|fff|fff|00853f|fdef42,e31b23|00853f|T|0
Air Côte d’Ivoire|CI|fff|fff|f77f00|ffffff,009e60|f77f00|O|1
ASKY|TG|fff|fff|0072bc|ffd200|0072bc|S|0
TAAG Angola|AO|fff|fff|fff|e4002b,f58220|e4002b|O|0
Air Peace|NG|fff|fff|002d72|ffffff|002d72|O|0
American Airlines|US|cfd5db|bcc3ca|fff|b61f23,0d73b1|3a4954|H8|0
Delta Air Lines|US|fff|dde2e7|0b1f41|c8102e,8b1a2b|0b1f41|B|0
United Airlines|US|fff|b7bec6|005daa|63b1e5|002244|G|0
Southwest Airlines|US|304cb2|c8102e|304cb2|c8102e,ffbf27|ffffff|B|1
JetBlue|US|fff|0033a0|0033a0|6cace4|0033a0|M|0
Alaska Airlines|US|fff|fff|01426a|00a67c,ffffff|01426a|P|1
Spirit Airlines|US|ffe600|ffe600|ffe600|1a1a1a|1a1a1a|P|1
Frontier Airlines|US|fff|fff|006341|8dc63f|006341|L|1
Hawaiian Airlines|US|fff|fff|413691|ce0c88,d9a6c8|413691|F|1
Allegiant Air|US|fff|fff|0065b3|f9a01b|0065b3|S|1
FedEx|US|fff|fff|4d148c|ff6600|4d148c|P|1
UPS|US|fff|fff|351c15|ffb500|351c15|D|1
Atlas Air|US|fff|fff|00205b|c5a24a|00205b|P|0
DHL|DE|ffcc00|ffcc00|ffcc00|d40511|d40511|B|1
Pan Am|US|fff|dfe4e8|fff|0071bc|0071bc|C|0
TWA|US|fff|fff|c8102e|ffffff|c8102e|P|0
Air Canada|CA|fff|1a1a1a|1a1a1a|d82e2e|1a1a1a|L|0
WestJet|CA|fff|fff|00a5bd|003d4c|003d4c|D|1
Air Transat|CA|fff|fff|00a0df|003a70|003a70|E|1
Porter|CA|fff|fff|003057|ffffff|003057|P|0
Aeroméxico|MX|fff|e6e9ec|0b2343|c8102e|0b2343|O|0
Volaris|MX|fff|fff|1a1a1a|a6228e,6cc04a|a6228e|M|0
Avianca|CO|fff|e6e9ec|da291c|ff671f|da291c|O|0
Copa Airlines|PA|fff|b7bec6|0f3d7c|d7a13b|0f3d7c|G|0
LATAM|CL|fff|fff|1b0088|ed1650|1b0088|D|1
GOL|BR|fff|fff|ff7020|ffffff|ff7020|C|1
Azul|BR|fff|fff|0b2a6f|009fe3,8dc63f|0b2a6f|M|1
VARIG|BR|fff|dfe4e8|003da5|ffcd00|003da5|S|0
Aerolíneas Argentinas|AR|fff|fff|00a3e0|0b2a6f|0b2a6f|O|1
Sky Airline|CL|fff|fff|7a2b8f|ffffff|7a2b8f|P|1
Cubana|CU|fff|fff|002a8f|cf142b|002a8f|D|0
Caribbean Airlines|TT|fff|fff|0072bc|e6007e,ffd200|5b2a86|O|1
Air Antilles|GP|fff|fff|ffd200|e4002b|0a2a66|S|0
Japan Airlines|JP|fff|fff|fff|c8102e|1a1a1a|C|0
ANA|JP|fff|e0e4e8|13448f|00a3e0|13448f|D|0
Peach|JP|fff|fff|c0157a|7a2182|c0157a|D|1
Korean Air|KR|8cc6e7|d9dde1|8cc6e7|c8102e,00338d|00338d|C|0
Asiana Airlines|KR|e6e2d8|d8d3c7|b7b1a5|c8102e,f2a900,0067b1|5a5148|B|0
Air China|CN|fff|c9ced4|fff|d7000f|1a1a1a|O|0
China Eastern|CN|fff|fff|fff|d7000f,0b3b8c|0b3b8c|O|0
China Southern|CN|fff|d7dce1|0083ca|e60012|0083ca|F|0
Hainan Airlines|CN|fff|d9c7a0|d71920|ffc20e|b5121b|V|1
XiamenAir|CN|fff|fff|0067b1|ffffff|0067b1|O|1
Cathay Pacific|HK|fff|c9ced4|00656b|ffffff|00656b|O|0
Hong Kong Airlines|HK|fff|fff|c8102e|ffffff|c8102e|F|0
China Airlines|TW|fff|d5d5e8|cbbde0|d4267d|3b2b7f|F|1
EVA Air|TW|fff|00693e|00693e|f58220|00693e|G|0
STARLUX|TW|ece9e4|d8d2c8|3a3f47|b5936b|6b4f35|E|1
Singapore Airlines|SG|fff|fff|0b2265|f2a900|0b2265|O|0
Scoot|SG|fff|ffe800|ffe800|1a1a1a|1a1a1a|P|1
Malaysia Airlines|MY|fff|fff|fff|c8102e,00256c|00256c|O|0
AirAsia|MY|e4002b|e4002b|e4002b|ffffff|ffffff|C|1
Thai Airways|TH|fff|fff|4b1e78|c5a24a,d6006d|4b1e78|O|0
Bangkok Airways|TH|fff|fff|0072bc|78be20|0072bc|F|1
Vietnam Airlines|VN|005f7b|fff|005f7b|c5a24a|c5a24a|F|1
VietJet Air|VN|fff|fff|e4002b|ffd200|e4002b|D|1
Garuda Indonesia|ID|fff|fff|00a3ad|0b2e4f|0b2e4f|O|0
Lion Air|ID|fff|fff|fff|e4002b|e4002b|P|0
Philippine Airlines|PH|fff|fff|0038a8|ce1126,fcd116|0038a8|S|0
Cebu Pacific|PH|fff|fff|ffd200|0072bc,00a651|0072bc|O|1
Air India|IN|fff|fff|8b0a1a|d6a23c,5b2a6e|c8102e|M|1
IndiGo|IN|fff|1b1f8a|1b1f8a|ffffff|1b1f8a|M|1
Vistara|IN|fff|fff|4a154b|c5a24a|4a154b|E|0
SriLankan Airlines|LK|fff|fff|0b3a6e|00a3a1,e4002b|0b3a6e|O|0
PIA Pakistan|PK|fff|fff|01411c|c5a24a|01411c|P|0
Biman Bangladesh|BD|fff|fff|006a4e|f42a41|006a4e|C|0
Air Astana|KZ|fff|fff|c9a45c|00778b|00778b|D|1
Uzbekistan Airways|UZ|fff|fff|0072bc|009b48|0072bc|O|0
Azerbaijan Airlines|AZ|fff|fff|00a3e0|0b2a6f|0b2a6f|O|1
MIAT Mongolian|MN|fff|fff|0a4ea2|c8102e|0a4ea2|O|0
Royal Brunei|BN|fff|fff|ffd200|1a1a1a|1a1a1a|P|1
Qantas|AU|fff|c9ced4|e0201b|ffffff|3a3a3a|O|1
Virgin Australia|AU|fff|fff|e4002b|5b2a86|e4002b|P|0
Jetstar|AU|d5d9dd|c9ced4|1a1a1a|ff5115|1a1a1a|E|0
Air New Zealand|NZ|fff|fff|1a1a1a|ffffff|1a1a1a|L|1
Fiji Airways|FJ|fff|efe9df|5c4033|b08d57|5c4033|M|1
Air Vanuatu|VU|fff|fff|009543|fdce12,d21034|009543|V|1`;
const x=c=>'#'+c;
export const COMPAGNIES=C.trim().split('\n').map(l=>{const[n,p,f,v,q,r,t,m,s]=l.split('|');const R=r.split(',').map(x);return{n,p,f:x(f),v:x(v),q:x(q),r:R[0],R,t:x(t),mo:m,suite:+s,cie:1}});
const PAL=[['0b3a84','e4002b'],['c8102e','ffd200'],['00693e','ffc20e'],['0072bc','f58220'],['5b2a86','00a3ad'],['00778b','c5a24a'],['1a1a1a','e4002b'],['f58220','0b2a6f'],['009543','0072bc'],['8b0a1a','c5a24a'],['00a3e0','0b2a6f'],['ffc20e','c8102e']],MO='VDOCSBPMTEGF';
export function autre([n,p]){let h=7;for(const c of n)h=(h*31+c.charCodeAt(0))>>>0;const[a,b]=PAL[h%PAL.length];return{n,p,f:'#fff',v:h&64?'#fff':'#dde2e7',q:x(a),r:x(b),R:[x(b),'#fff'],t:x(a),mo:MO[(h>>8)%MO.length],suite:h>>4&1,cie:1,auto:1}}
