globalThis.PortfolioEdge={
 bounds(width,height,size=84,margin=12){const left=Math.min(margin,Math.max(0,(width-size)/2)),top=Math.min(margin,Math.max(0,(height-size)/2));return{left,top,w:Math.max(0,width-size-left*2),h:Math.max(0,height-size-top*2)};},
 point(distance,b){const length=2*(b.w+b.h);if(!length)return{x:b.left,y:b.top};let p=((distance%length)+length)%length;if(p<=b.w)return{x:b.left+p,y:b.top};p-=b.w;if(p<=b.h)return{x:b.left+b.w,y:b.top+p};p-=b.h;if(p<=b.w)return{x:b.left+b.w-p,y:b.top+b.h};return{x:b.left,y:b.top+b.h-(p-b.w)};}
};
