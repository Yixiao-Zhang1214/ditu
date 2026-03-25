const fs = require('fs');
const https = require('https');

// This script will fetch city level data dynamically when a province is clicked,
// but for now let's just make sure we have the structure ready in the component.
// Aliyun datav API uses adcode to get sub-level data: https://geo.datav.aliyun.com/areas_v3/bound/${adcode}_full.json
