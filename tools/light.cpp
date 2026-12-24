// Offline visibility integration. No ray-tracing code or geometry download is needed at runtime.
#include <embree3/rtcore.h>
#include <png.h>
#include <cmath>
#include <array>
#include <vector>
#include <fstream>
#include <algorithm>
#include <iostream>

struct Vec {
  float x, y, z;
  Vec operator+(Vec a) const { return {x+a.x,y+a.y,z+a.z}; }
  Vec operator-(Vec a) const { return {x-a.x,y-a.y,z-a.z}; }
  Vec operator*(float a) const { return {x*a,y*a,z*a}; }
  Vec cross(Vec a) const { return {y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x}; }
  float dot(Vec a) const { return x*a.x+y*a.y+z*a.z; }
  Vec unit() const { return *this * (1 / sqrtf(std::max(1e-16f, dot(*this)))); }
};
struct Vertex { Vec pos, normal; };
struct Surface { float x, y, w, h; Vec pos, u, v; };

RTCScene scene;
Vec lamps[2];
int samples;
std::vector<Vec> disk;

float hit(Vec p, Vec d, float maxDistance) {
  RTCIntersectContext ctx;
  rtcInitIntersectContext(&ctx);
  RTCRayHit ray;
  ray.ray = {p.x,p.y,p.z,0.00025f, d.x,d.y,d.z,0,maxDistance,~0u,0,0};
  ray.hit.geomID = RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(scene,&ctx,&ray);
  return ray.ray.tfar;
}

Vec visibility(Vec p, Vec n) {
  const auto axis = (std::abs(n.x) > 0.85f ? Vec{0,1,0} : Vec{1,0,0});
  Vec u = n.cross(axis).unit(), v = n.cross(u);
  p = p + n * 0.00085f;
  // Rotate a low-discrepancy sequence at each surface sample to break up penumbra bands.
  float seed = sinf(p.dot({3123,6439,157})) * 17052.8f;
  float sn = sinf(seed), cs = cosf(seed);
  Vec t = u*cs + v*sn, b = v*cs - u*sn;
  float ao = 0;
  for (auto s: disk) {
    Vec dir = t*s.x + b*s.y + n*s.z;
    float d = hit(p,dir,1.65f);
    ao += std::min(1.f, 1.24f*d/(d+0.39f));
  }
  float light[2] = {};
  for (int j=0;j<2;j++) {
    Vec dir = lamps[j]-p;
    if (n.dot(dir) < -0.1f) continue;
    for (auto s: disk) {
      float x = cs*s.x-sn*s.y, y = sn*s.x+cs*s.y;
      Vec offset = Vec{x*0.85f,x*(j==0?0.46f:-0.46f)+y*0.26f,y*0.96f}*0.435f;
      if (hit(p,dir+offset,1.f) >= 1.f) light[j]++;
    }
  }
  return Vec{ao,light[0],light[1]} * (1.f / samples);
}

int main(int argc, char** argv) {
  if (argc != 4) return 1;
  std::ifstream file(argv[1],std::ios::binary);
  auto read = [&](auto* p, int count) { file.read(reinterpret_cast<char*>(p),sizeof(*p)*count); };
  float metadata[5];
  read(metadata,5);
  int width = metadata[0], height = metadata[1], numVertices = metadata[2], numPlanes = metadata[3], count = metadata[4];
  read(lamps,2);
  std::vector<Vertex> vertices(numVertices);
  std::vector<Surface> planes(numPlanes);
  read(vertices.data(),numVertices);
  read(planes.data(),numPlanes);
  RTCDevice device = rtcNewDevice(nullptr);
  scene = rtcNewScene(device);
  auto geo = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_TRIANGLE);
  auto p = static_cast<Vec*>(rtcSetNewGeometryBuffer(geo,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,12,count*3));
  auto idx = static_cast<unsigned*>(rtcSetNewGeometryBuffer(geo,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,12,count));
  read(p,count*3);
  if (!file) return 2;
  for (int i=0;i<count*3;i++) idx[i]=i;
  rtcCommitGeometry(geo);
  rtcAttachGeometry(scene,geo);
  rtcReleaseGeometry(geo);
  rtcCommitScene(scene);

  samples = std::max(1,atoi(argv[2]));
  for (int i=0;i<samples;i++) {
    float r = (i+0.5f)/samples, a=i*2.399963f;
    disk.push_back({sqrtf(r)*cosf(a),sqrtf(r)*sinf(a),sqrtf(1.f-r)});
  }
  std::vector<Vec> atlas(width*height,{1,1,1});
  #pragma omp parallel for schedule(dynamic,128)
  for (int i=0;i<numVertices;i++) atlas[i+1] = visibility(vertices[i].pos,vertices[i].normal);
  for (const auto& s: planes) {
    Vec n = s.u.cross(s.v).unit();
    int w=s.w, h=s.h;
    std::vector<Vec> temp(w*h);
    #pragma omp parallel for schedule(dynamic,1)
    for (int y=0;y<h;y++) {
      for (int x=0;x<w;x++) {
        auto pos = s.pos+s.u*(x/(s.w-1))+s.v*(y/(s.h-1));
        temp[y*w+x] = visibility(pos,n);
      }
    }
    // A compact reconstruction filter smooths the broad penumbras without erasing contact shadows.
    for (int y=0;y<h;y++) for (int x=0;x<w;x++) {
      Vec sum={0,0,0};
      constexpr float kernel[] = {1,4,6,4,1};
      for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) {
        sum = sum + temp[std::clamp(y+i,0,h-1)*w + std::clamp(x+j,0,w-1)]*(kernel[i+2]*kernel[j+2]);
      }
      atlas[(int(s.y)+y)*width+int(s.x)+x] = sum*(1.f/256);
    }
  }
  std::vector<unsigned char> pixels;
  for (auto c: atlas) for (float f: {c.x,c.y,c.z}) pixels.push_back(std::clamp(f,0.f,1.f)*255+0.5f);
  png_image image{};
  image.version=PNG_IMAGE_VERSION;
  image.width=width;
  image.height=height;
  image.format=PNG_FORMAT_RGB;
  int ok = png_image_write_to_file(&image,argv[3],0,pixels.data(),0,nullptr);
  rtcReleaseScene(scene);
  rtcReleaseDevice(device);
  return ok ? 0 : 3;
}