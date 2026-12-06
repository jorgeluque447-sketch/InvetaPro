package pe.shalom.logistics;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.client.RestClient;

@SpringBootApplication
public class ShalomApplication {
    public static void main(String[] args) {
        SpringApplication.run(ShalomApplication.class, args);
    }

    @Bean
    RestClient sunatRestClient(RestClient.Builder builder,
                              @org.springframework.beans.factory.annotation.Value("${sunat.mock-url}") String mockUrl) {
        return builder.baseUrl(mockUrl).build();
    }
}
