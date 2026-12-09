export default { content: ['./index.html','./src/**/*.{js,jsx}'],
  theme: { extend: { colors: { blood: { 50:'#fdf2f2',100:'#fbe0e0',600:'#b91c1c',700:'#991b1b',800:'#7f1d1d',900:'#5f1414' } },
    keyframes: { up: { from:{opacity:0,transform:'translateY(12px)'}, to:{opacity:1,transform:'none'} } }, animation: { up: 'up .5s ease both' } } } };